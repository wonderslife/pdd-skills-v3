<template>
  <div class="hero text-center" style="color: #7c3aed">
    <span class="pill">NEW</span>
    <h1 class="title">Elevate Your Workflow</h1>
    <p>一站式智能赋能平台，极致丝滑体验，开启 AI 之旅</p>
    <p>Lorem ipsum dolor sit amet</p>
    <p>99.9% 满意度 · 10,000+ 用户</p>
    <div @click="go">点击查看</div>
    <button class="primary-btn">Get Started</button>
    <span class="eyebrow">01 // OVERVIEW</span>
    <div class="icon">🚀</div>
    <p class="stat">● READY</p>
    <p>AGENTS.md 约定见 PRD 第 4 章</p>
    <input placeholder="邮箱" />
    <p class="quote">— 张三 CEO</p>
    <button aria-label="Open menu">☰</button>
    <div class="grid grid-cols-3">
      <div class="card rounded-2xl">卡片一</div>
      <div class="bg-gradient-to-r from-purple-500 to-indigo-500">渐变卡片</div>
    </div>
    <img src="https://picsum.photos/200" alt="占位图" />
    <table>
      <tr><td>12</td><td>订单</td></tr>
    </table>
  </div>
</template>
<script setup>
import { Button } from '@/components/ui/button'
import { Home } from 'lucide-react'
import { Bell } from '@heroicons/react/24/outline'
function go() {}
</script>
<style scoped>
.hero {
  font-family: Inter, sans-serif;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  transition-duration: 500ms;
  transition: all 0.5s ease;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.2);
  animation: pop 1s cubic-bezier(0.68, -0.55, 0.265, 1.55);
}
.title {
  background: linear-gradient(90deg, #8b5cf6, #6366f1);
  background-clip: text;
  -webkit-text-fill-color: transparent;
  text-transform: uppercase;
}
.eyebrow { letter-spacing: 0.2em; text-transform: uppercase; }
.primary-btn { min-height: 16px; border-radius: 16px; outline: none; z-index: 999; }
.pill { backdrop-filter: blur(8px); }
.glow { background: radial-gradient(circle, #8b5cf6, transparent); }
.orb { filter: blur(40px); }
</style>
