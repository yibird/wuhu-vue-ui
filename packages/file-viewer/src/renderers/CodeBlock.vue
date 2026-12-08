<script lang="ts">
type CodeHighlighterModule = typeof import('../core/code')

let sharedHighlighter: CodeHighlighterModule | null = null
let sharedLoadingPromise: Promise<CodeHighlighterModule> | null = null

function loadSharedHighlighter(): Promise<CodeHighlighterModule> {
  if (sharedHighlighter) return Promise.resolve(sharedHighlighter)
  if (!sharedLoadingPromise) {
    sharedLoadingPromise = import('../core/code')
      .then((mod) => {
        sharedHighlighter = mod
        return mod
      })
      .catch((error) => {
        sharedLoadingPromise = null
        throw error
      })
  }
  return sharedLoadingPromise
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import type { CodeToken, CodeTokenType } from '../core/code'

const highlighter = shallowRef<CodeHighlighterModule | null>(sharedHighlighter)
let unmounted = false

function loadHighlighter() {
  if (highlighter.value) return
  void loadSharedHighlighter()
    .then((mod) => {
      if (!unmounted) highlighter.value = mod
    })
    .catch(() => {
      // Fall back to plain unhighlighted rendering when the chunk fails to load.
    })
}

const props = withDefaults(
  defineProps<{
    code: string
    language?: string
    lineNumbers?: boolean
    wrap?: boolean
  }>(),
  {
    language: 'plaintext',
    lineNumbers: true,
    wrap: false,
  },
)

onMounted(loadHighlighter)
onBeforeUnmount(() => {
  unmounted = true
})

const lines = computed<CodeToken[][]>(() => {
  const mod = highlighter.value
  if (!mod || props.language === 'plaintext') {
    return props.code.split(/\r?\n/).map((line) => (line ? [{ text: line, type: 'plain' }] : []))
  }
  return mod.tokensToLines(mod.tokenizeCode(props.code, props.language))
})

const digits = computed(() => String(lines.value.length).length)

function tokenClass(type: CodeTokenType): string {
  return highlighter.value?.codeTokenClass(type) ?? ''
}
</script>

<template>
  <div
    class="w-file-viewer__code"
    :class="{ 'is-wrap': wrap }"
    :style="{ '--w-file-viewer-code-digits': String(digits) }"
  >
    <div v-for="(line, index) in lines" :key="index" class="w-file-viewer__code-line">
      <span v-if="lineNumbers" class="w-file-viewer__line-number">{{ index + 1 }}</span>
      <span class="w-file-viewer__line-content">
        <template v-for="(token, tokenIndex) in line" :key="tokenIndex">
          <span v-if="token.type !== 'plain'" :class="tokenClass(token.type)">{{
            token.text
          }}</span>
          <template v-else>{{ token.text }}</template>
        </template>
        <template v-if="line.length === 0">&#8203;</template>
      </span>
    </div>
  </div>
</template>
