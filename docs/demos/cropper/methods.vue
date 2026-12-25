<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { Cropper } from '@wuhu-vue-ui/cropper'
import type { CropperData, CropperExpose } from '@wuhu-vue-ui/cropper'
import './demo.less'

interface EventLogEntry {
  id: number
  text: string
}

const cropperRef = ref<CropperExpose | null>(null)
const selection = ref<CropperData | null>(null)
const events = ref<EventLogEntry[]>([])
let nextEventId = 0

function log(message: string) {
  nextEventId += 1
  events.value = [{ id: nextEventId, text: message }, ...events.value].slice(0, 5)
}

function handleCrop(data: CropperData) {
  selection.value = data
}

function zoomBy(scale: number) {
  cropperRef.value?.zoom(scale)
  log(`zoom(${scale > 0 ? '+' : ''}${scale})`)
}

function rotateBy(degrees: number) {
  cropperRef.value?.rotate(degrees)
  log(`rotate(${degrees})`)
}

function applySelection() {
  cropperRef.value?.setData({ x: 40, y: 40, width: 220, height: 140 })
  log('setData({ x: 40, y: 40, width: 220, height: 140 })')
}

function resetAll() {
  cropperRef.value?.reset()
  log('reset()')
}
</script>

<template>
  <div class="cropper-api">
    <Cropper
      ref="cropperRef"
      src="/samples/banner.png"
      :height="320"
      :initial-coverage="0.7"
      :toolbar="false"
      @crop="handleCrop"
    >
      <template #default="{ ready }">
        <div class="cropper-toolbar">
          <button type="button" :disabled="!ready" aria-label="缩小" @click="zoomBy(-0.1)">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h14" />
            </svg>
          </button>
          <button type="button" :disabled="!ready" aria-label="放大" @click="zoomBy(0.1)">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          <button type="button" :disabled="!ready" aria-label="向左旋转" @click="rotateBy(-90)">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
          <button type="button" :disabled="!ready" aria-label="向右旋转" @click="rotateBy(90)">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
          </button>
          <button type="button" :disabled="!ready" @click="resetAll">重置</button>
        </div>
      </template>
    </Cropper>

    <div class="cropper-api__actions">
      <Button @click="applySelection">setData 应用选区</Button>
      <span class="hint">所有操作都通过 ref 暴露的实例方法完成，无需访问内部 DOM。</span>
    </div>

    <div class="cropper-readout">
      <div>
        <span>x / y</span>
        {{ selection ? `${Math.round(selection.x)}, ${Math.round(selection.y)}` : '—' }}
      </div>
      <div>
        <span>width × height</span>
        {{ selection ? `${Math.round(selection.width)} × ${Math.round(selection.height)}` : '—' }}
      </div>
      <div>
        <span>最近操作</span>
        {{ events[0]?.text ?? '—' }}
      </div>
    </div>

    <div class="event-log">
      <span v-if="events.length === 0" class="hint">操作日志将显示在这里</span>
      <span v-for="event in events" :key="event.id" class="event-chip">{{ event.text }}</span>
    </div>
  </div>
</template>
