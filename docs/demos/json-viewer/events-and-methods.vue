<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { JsonViewer } from '@wuhu-vue-ui/json-viewer'
import type {
  JsonViewerExpose,
  JsonViewerNodeEvent,
  JsonViewerResolvedTheme,
} from '@wuhu-vue-ui/json-viewer'

const viewerRef = ref<JsonViewerExpose | null>(null)
const events = ref<string[]>([])
const formattedPreview = ref('')

const sample = {
  project: 'wuhu-vue-ui',
  stack: ['vue3', 'typescript', 'rspress'],
  meta: {
    version: '0.0.1',
    license: 'MIT',
    docs: {
      framework: 'rspress',
      demos: 'vue',
    },
  },
}

function pushEvent(entry: string) {
  events.value = [entry, ...events.value].slice(0, 6)
}

function handleSelect(node: JsonViewerNodeEvent) {
  pushEvent(`select · ${node.path} (${node.type})`)
}

function handleToggle(payload: { path: string; expanded: boolean }) {
  pushEvent(`toggle · ${payload.path} -> ${payload.expanded ? '展开' : '折叠'}`)
}

function handleCopy(payload: { text: string; path: string }) {
  pushEvent(`copy · ${payload.path} (${payload.text.length} 字符)`)
}

function handleThemeUpdate(theme: JsonViewerResolvedTheme) {
  pushEvent(`update:theme · ${theme}`)
}

function runSearch() {
  viewerRef.value?.search('vue')
  pushEvent('method · search("vue")')
}

function readFormatted() {
  const text = viewerRef.value?.getFormattedValue() ?? ''
  formattedPreview.value = `getFormattedValue() 共 ${text.split('\n').length} 行 · ${text.length} 字符`
}
</script>

<template>
  <div class="jv-events-demo">
    <div class="demo-actions">
      <Button size="small" @click="viewerRef?.expandAll()">expandAll()</Button>
      <Button size="small" @click="viewerRef?.collapseAll(1)">collapseAll(1)</Button>
      <Button size="small" @click="viewerRef?.togglePath('$.meta')">togglePath('$.meta')</Button>
      <Button size="small" @click="runSearch">search('vue')</Button>
      <Button size="small" @click="viewerRef?.nextMatch()">nextMatch()</Button>
      <Button size="small" @click="viewerRef?.prevMatch()">prevMatch()</Button>
      <Button size="small" @click="viewerRef?.copy('$.meta')">copy('$.meta')</Button>
      <Button size="small" @click="viewerRef?.toggleTheme()">toggleTheme()</Button>
      <Button size="small" @click="viewerRef?.focus()">focus()</Button>
      <Button size="small" @click="readFormatted">getFormattedValue()</Button>
    </div>

    <JsonViewer
      ref="viewerRef"
      :value="sample"
      :expand-depth="2"
      height="280px"
      @select="handleSelect"
      @toggle="handleToggle"
      @copy="handleCopy"
      @update:theme="handleThemeUpdate"
    />

    <div class="jv-events-demo__footer">
      <div class="event-log">
        <span v-if="events.length === 0" class="hint">
          点击节点、展开折叠、复制或调用上方方法，事件日志会实时显示在此处
        </span>
        <span v-for="(item, index) in events" :key="`${index}-${item}`" class="event-chip">
          {{ item }}
        </span>
      </div>
      <div v-if="formattedPreview" class="hint">{{ formattedPreview }}</div>
    </div>
  </div>
</template>

<style lang="less">
.jv-events-demo {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__footer {
    display: flex;
    flex-direction: column;
    gap: 4px;

    .event-log {
      margin-top: 0;
    }

    .hint {
      margin: 0;
    }
  }
}
</style>
