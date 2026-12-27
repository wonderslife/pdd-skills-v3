<template>
  <section class="order-panel">
    <h1 data-copy-key="normal.title">订单列表</h1>
    <p data-copy-key="normal.hint">共 12 条待处理订单。</p>
    <button type="button" class="primary-btn" data-copy-key="normal.cta" @click="save">保存修改</button>
  </section>
</template>
<script setup>
function save() {}
</script>
<style scoped>
.order-panel { display: grid; gap: 12px; }
.primary-btn {
  min-height: 44px;
  border-radius: 6px;
  background: var(--color-primary);
  color: var(--color-ink);
  transition: opacity 120ms ease-out;
}
.primary-btn:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .primary-btn { transition-duration: 0.01ms; }
}
</style>
