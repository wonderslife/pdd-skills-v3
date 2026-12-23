// lib/mcp-server.js - PDD MCP Server
// 实现MCP协议的资源定义和工具定义，让AI工具可以调用PDD能力

import http from 'node:http';
import { URL } from 'node:url';
import { log } from './utils/logger.js';
// FP-TOKO-003：CAG 装配报价单 resource 数据源（新增，不改动既有 resource）
import { getLatestManifest } from './context-assembly/index.js';

/**
 * PDD资源定义
 * 定义了MCP协议中暴露的PDD核心资源
 */
const PDD_RESOURCES = {
  'pdd://specs': {
    name: 'Development Specs',
    description: 'All development specifications generated from feature matrices'
  },
  'pdd://features': {
    name: 'Feature Matrix',
    description: 'Extracted feature matrices from PRD documents'
  },
  'pdd://reviews': {
    name: 'Code Reviews',
    description: 'Code review reports and quality assessments'
  },
  'pdd://status': {
    name: 'Project Status',
    description: 'Current project status and progress tracking'
  },
  // FP-TOKO-003：CAG 装配报价单（新增 resource；旧 client 无感——仅 listResources 追加一项）
  'pdd://context/manifest': {
    name: 'Context Assembly Manifest',
    description: '最近一次 CAG 四层装配报价单（FP-TOKO-003 §1.2 Schema）'
  }
};

/**
 * PDD工具定义
 *
 * Phase 4（2026-12-23）裁决：原 6 个工具（generate_spec / implement_feature / verify_feature /
 * code_review / analyze_business / extract_features）均为"仅回显入参"的 stub，按 fail-closed
 * 原则整体下线——暴露假工具比不暴露更糟（callTool 对未知工具返回 isError，语义安全）。
 *
 * 恢复条件（三者满足其一方可重新登记）：
 *   1. lib/ 层有非 CLI 导向的真实实现（不 console.log、不 process.exit，返回结构化结果）——
 *      verify.js 的 verifyFeature 当前为 CLI 导向，直接接线会终止 MCP server 进程；
 *   2. 或经子进程/适配层封装为可安全调用的形式；
 *   3. 能力经 `pdd` CLI 与技能层提供，MCP 工具层不重复暴露 CLI 已覆盖的面。
 */
const PDD_TOOLS = [];

/**
 * PDD MCP Server 类
 * 实现Model Context Protocol服务端，提供资源和工具访问能力
 */
export class PDDMCPServer {
  constructor(options = {}) {
    this.port = options.port || 9090;
    this.host = options.host || 'localhost';
    this.server = null;
    this.toolHandlers = new Map();
    this.resourceHandlers = new Map();
    this.initialized = false;

    // 注册默认的工具处理器
    this._registerDefaultHandlers();
  }

  /**
   * 注册默认的工具和资源处理器
   * @private
   */
  _registerDefaultHandlers() {
    // FP-TOKO-003：CAG 装配报价单默认 resource handler（新增；无装配时返回状态说明不下发 null）
    this.resourceHandlers.set('pdd://context/manifest', async () => ({
      contents: [{
        uri: 'pdd://context/manifest',
        mimeType: 'application/json',
        text: JSON.stringify(getLatestManifest() ?? { status: 'no-assembly-yet' }, null, 2)
      }]
    }));

    // 工具处理器：Phase 4 起默认为空（原 6 个 stub 已下线，见 PDD_TOOLS 注释）。
    // 外部宿主仍可经 registerTool() 注册自有工具。
  }

  /**
   * 初始化MCP服务器
   */
  async initialize() {
    if (this.initialized) {
      return;
    }

    log('info', 'Initializing PDD MCP Server...');
    this.initialized = true;
    log('success', 'PDD MCP Server initialized successfully');
  }

  /**
   * 列出所有可用的资源
   * @returns {Object} 资源列表
   */
  async listResources() {
    if (!this.initialized) {
      throw new Error('Server not initialized. Call initialize() first.');
    }

    return Object.entries(PDD_RESOURCES).map(([uri, info]) => ({
      uri,
      name: info.name,
      description: info.description,
      mimeType: 'application/json'
    }));
  }

  /**
   * 列出所有可用的工具
   * @returns {Array} 工具列表
   */
  async listTools() {
    if (!this.initialized) {
      throw new Error('Server not initialized. Call initialize() first.');
    }

    return PDD_TOOLS.map(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema
    }));
  }

  /**
   * 调用指定工具
   * @param {string} name - 工具名称
   * @param {Object} args - 工具参数
   * @returns {Object} 工具执行结果
   */
  async callTool(name, args) {
    if (!this.initialized) {
      throw new Error('Server not initialized. Call initialize() first.');
    }

    const handler = this.toolHandlers.get(name);
    if (!handler) {
      return {
        content: [{
          type: 'text',
          text: `Unknown tool: ${name}`
        }],
        isError: true
      };
    }

    try {
      log('info', `Calling tool: ${name}`);
      const result = await handler(args);
      return result;
    } catch (error) {
      log('error', `Tool execution failed: ${name}`, error.message);
      return {
        content: [{
          type: 'text',
          text: `Error executing ${name}: ${error.message}`
        }],
        isError: true
      };
    }
  }

  /**
   * 读取指定的资源
   * @param {string} uri - 资源URI
   * @returns {Object} 资源内容
   */
  async readResource(uri) {
    if (!this.initialized) {
      throw new Error('Server not initialized. Call initialize() first.');
    }

    const resourceInfo = PDD_RESOURCES[uri];
    if (!resourceInfo) {
      throw new Error(`Resource not found: ${uri}`);
    }

    // 这里可以扩展为从文件系统或数据库读取实际数据
    const handler = this.resourceHandlers.get(uri);
    if (handler) {
      return await handler(uri);
    }

    return {
      contents: [{
        uri,
        mimeType: 'application/json',
        text: JSON.stringify({
          uri,
          name: resourceInfo.name,
          description: resourceInfo.description,
          timestamp: new Date().toISOString()
        }, null, 2)
      }]
    };
  }

  /**
   * 注册自定义工具处理器
   * @param {string} name - 工具名称
   * @param {Function} handler - 处理函数
   */
  registerToolHandler(name, handler) {
    this.toolHandlers.set(name, handler);
    log('info', `Registered custom tool handler: ${name}`);
  }

  /**
   * 注册自定义资源处理器
   * @param {string} uri - 资源URI
   * @param {Function} handler - 处理函数
   */
  registerResourceHandler(uri, handler) {
    this.resourceHandlers.set(uri, handler);
    log('info', `Registered custom resource handler: ${uri}`);
  }

  /**
   * 处理HTTP请求
   * @private
   */
  _handleRequest(req, res) {
    const url = new URL(req.url, `http://${this.host}:${this.port}`);

    // 设置CORS头
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    // MCP协议端点路由
    if (url.pathname === '/mcp' && req.method === 'POST') {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', async () => {
        try {
          const request = JSON.parse(body);
          const response = await this._processRequest(request);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(response));
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: error.message,
            code: 'INVALID_REQUEST'
          }));
        }
      });
    } else if (url.pathname === '/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }));
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
    }
  }

  /**
   * 处理MCP请求
   * @private
   */
  async _processRequest(request) {
    const { method, params } = request;

    switch (method) {
      case 'initialize':
        await this.initialize();
        return {
          jsonrpc: '2.0',
          id: request.id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: {
              tools: {},
              resources: {},
              transports: MCP_TRANSPORTS  // FP-TOKO-006 §1.3：Streamable HTTP 支持声明
            },
            serverInfo: {
              name: 'pdd-mcp-server',
              version: '1.0.0'
            }
          }
        };

      case 'tools/list':
        const tools = await this.listTools();
        return {
          jsonrpc: '2.0',
          id: request.id,
          result: { tools }
        };

      case 'tools/call':
        const toolResult = await this.callTool(params.name, params.arguments);
        return {
          jsonrpc: '2.0',
          id: request.id,
          result: toolResult
        };

      case 'resources/list':
        const resources = await this.listResources();
        return {
          jsonrpc: '2.0',
          id: request.id,
          result: { resources }
        };

      case 'resources/read':
        const resourceResult = await this.readResource(params.uri);
        return {
          jsonrpc: '2.0',
          id: request.id,
          result: resourceResult
        };

      default:
        return {
          jsonrpc: '2.0',
          id: request.id,
          error: {
            code: -32601,
            message: `Method not found: ${method}`
          }
        };
    }
  }

  /**
   * 启动MCP服务器
   * @param {number} port - 监听端口（可选）
   */
  start(port) {
    if (port) this.port = port;

    this.server = http.createServer(this._handleRequest.bind(this));

    return new Promise((resolve, reject) => {
      this.server.listen(this.port, this.host, () => {
        log('success', `PDD MCP Server running at http://${this.host}:${this.port}`);
        log('info', `Available endpoints:`);
        log(`info`, `  - POST /mcp  - MCP protocol endpoint`);
        log(`info`, `  - GET  /health - Health check endpoint`);
        resolve(this);
      });

      this.server.on('error', (error) => {
        log('error', 'Failed to start MCP Server', error.message);
        reject(error);
      });
    });
  }

  /**
   * 停止MCP服务器
   */
  stop() {
    return new Promise((resolve, reject) => {
      if (!this.server) {
        resolve();
        return;
      }

      this.server.close((error) => {
        if (error) {
          reject(error);
        } else {
          log('info', 'PDD MCP Server stopped');
          this.server = null;
          resolve();
        }
      });
    });
  }
}

/**
 * FP-TOKO-006 §1.3：transport 支持声明（MCP 通道）
 * Streamable HTTP（POST /mcp，既有 http.createServer 通道）+ 旧 client stdio 回退口径。
 */
export const MCP_TRANSPORTS = Object.freeze(['stdio', 'streamable-http']);

/**
 * transport 协商（T4：不支持 Streamable HTTP 的旧 client 经 Negotiate 自动回退）
 * @param {Object} [clientCapabilities] - client initialize 能力声明
 *   （{transports:[...]} 数组形式或 {transport:'...'} 单值形式）
 * @returns {'streamable-http'|'stdio'} 协商结果；未声明/不支持一律回退 stdio
 */
export function negotiateTransport(clientCapabilities) {
  const caps = clientCapabilities || {};
  const declared = Array.isArray(caps.transports)
    ? caps.transports
    : (caps.transport ? [caps.transport] : []);
  return declared.includes('streamable-http') ? 'streamable-http' : 'stdio';
}

/**
 * 导出常量供外部使用
 */
export { PDD_RESOURCES, PDD_TOOLS };

/**
 * 创建并启动MCP服务器的便捷函数
 * @param {Object} options - 配置选项
 * @returns {Promise<PDDMCPServer>} 服务器实例
 */
export async function createMCPServer(options = {}) {
  const server = new PDDMCPServer(options);
  await server.initialize();
  return server;
}
