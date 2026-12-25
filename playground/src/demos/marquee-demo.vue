<script setup lang="ts">
import { Marquee } from '@wuhu-vue-ui/marquee'
import DemoCard from '../components/demo-card.vue'

const stack = [
  { label: 'Vue 3', tone: 'primary' },
  { label: 'Vite', tone: 'info' },
  { label: 'TypeScript', tone: 'info' },
  { label: 'Less', tone: 'warning' },
  { label: 'VitePress', tone: 'success' },
  { label: 'pnpm', tone: 'warning' },
  { label: 'Vitest', tone: 'success' },
  { label: 'Oxlint', tone: 'danger' },
  { label: 'CSS Variables', tone: 'primary' },
]

const testimonials = [
  {
    initials: 'JK',
    name: 'Jack',
    handle: '@jack',
    tone: 'primary',
    quote: '这套组件的细节比我自己写的还稳，跑马灯终于不用每次重写。',
  },
  {
    initials: 'JL',
    name: 'Jill',
    handle: '@jill',
    tone: 'success',
    quote: '动画很克制，悬浮暂停这点很实用，阅读长内容时不会被打断。',
  },
  {
    initials: 'JN',
    name: 'John',
    handle: '@john',
    tone: 'info',
    quote: '把跑马灯做成可复用组件，省了很多重复代码，API 也很直观。',
  },
  {
    initials: 'JA',
    name: 'Jane',
    handle: '@jane',
    tone: 'warning',
    quote: '纵向和 3D 都能直接用，内容不足时还会自动补足副本。',
  },
  {
    initials: 'JY',
    name: 'Jenny',
    handle: '@jenny',
    tone: 'danger',
    quote: '无障碍处理得不错，减少动态效果时会停下来并允许滚动。',
  },
  {
    initials: 'JS',
    name: 'James',
    handle: '@james',
    tone: 'primary',
    quote: '复制粘贴就能跑，文档把 duration、gap 和方向都解释清楚了。',
  },
]
</script>

<template>
  <div class="demo-grid">
    <DemoCard
      title="无限横向滚动"
      description="内容自动复制并在首尾无缝衔接；悬浮暂停，移开后继续。"
      wide
    >
      <Marquee class="marquee-demo__logos" :duration="22" :gap="12" pause-on-hover>
        <span
          v-for="item in stack"
          :key="item.label"
          class="marquee-demo__chip"
          :data-tone="item.tone"
        >
          <span class="marquee-demo__dot" aria-hidden="true" />
          {{ item.label }}
        </span>
      </Marquee>
      <p class="hint">内容不足一屏时会自动增加副本，避免出现空白。</p>
    </DemoCard>

    <DemoCard
      title="纵向滚动"
      description='direction="up" 切换为纵向；给容器设置高度即可裁切。'
      wide
    >
      <Marquee
        class="marquee-demo__vertical"
        direction="up"
        :duration="30"
        :gap="14"
        pause-on-hover
      >
        <article v-for="item in testimonials" :key="item.handle" class="marquee-demo__card">
          <header>
            <span class="marquee-demo__avatar" :data-tone="item.tone">{{ item.initials }}</span>
            <span class="marquee-demo__identity">
              <strong>{{ item.name }}</strong>
              <small>{{ item.handle }}</small>
            </span>
          </header>
          <p class="marquee-demo__quote">“{{ item.quote }}”</p>
        </article>
      </Marquee>
      <p class="hint">纵向容器需要显式高度，组件只负责位移与裁切。</p>
    </DemoCard>

    <DemoCard
      title="3D 透视"
      description="外层加 perspective 与旋转即可；Marquee 本身仍是无缝位移。"
      wide
    >
      <div class="marquee-demo__stage">
        <div class="marquee-demo__wall">
          <Marquee direction="up" :duration="34" :gap="14" pause-on-hover>
            <article
              v-for="item in testimonials.slice(0, 3)"
              :key="item.handle"
              class="marquee-demo__card marquee-demo__card--stage"
            >
              <header>
                <span class="marquee-demo__avatar" :data-tone="item.tone">{{ item.initials }}</span>
                <span class="marquee-demo__identity">
                  <strong>{{ item.name }}</strong>
                  <small>{{ item.handle }}</small>
                </span>
              </header>
              <p class="marquee-demo__quote">“{{ item.quote }}”</p>
            </article>
          </Marquee>

          <Marquee direction="down" :duration="40" :gap="14" pause-on-hover>
            <article
              v-for="item in testimonials.slice(2, 5)"
              :key="item.handle"
              class="marquee-demo__card marquee-demo__card--stage"
            >
              <header>
                <span class="marquee-demo__avatar" :data-tone="item.tone">{{ item.initials }}</span>
                <span class="marquee-demo__identity">
                  <strong>{{ item.name }}</strong>
                  <small>{{ item.handle }}</small>
                </span>
              </header>
              <p class="marquee-demo__quote">“{{ item.quote }}”</p>
            </article>
          </Marquee>

          <Marquee direction="up" :duration="30" :gap="14" pause-on-hover>
            <article
              v-for="item in testimonials.slice(3)"
              :key="item.handle"
              class="marquee-demo__card marquee-demo__card--stage"
            >
              <header>
                <span class="marquee-demo__avatar" :data-tone="item.tone">{{ item.initials }}</span>
                <span class="marquee-demo__identity">
                  <strong>{{ item.name }}</strong>
                  <small>{{ item.handle }}</small>
                </span>
              </header>
              <p class="marquee-demo__quote">“{{ item.quote }}”</p>
            </article>
          </Marquee>
        </div>
      </div>
      <p class="hint">3D 效果由 demo 的 CSS 提供，组件保持通用。</p>
    </DemoCard>
  </div>
</template>

<style scoped>
.marquee-demo__logos {
  padding: 4px 0;
  mask-image: linear-gradient(to right, transparent, #000 6%, #000 94%, transparent);
}

.marquee-demo__chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 16px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-full, 9999px);
  background: var(--w-color-surface-elevated, #ffffff);
  box-shadow: var(--w-shadow-xs, 0 1px 1px rgba(15, 23, 42, 0.04));
  color: var(--w-color-text, #0f172a);
  font-size: var(--w-font-size-sm, 13px);
  font-weight: var(--w-font-weight-medium, 500);
  white-space: nowrap;
}

.marquee-demo__dot {
  width: 7px;
  height: 7px;
  flex: none;
  border-radius: var(--w-radius-full, 9999px);
  background: var(--marquee-demo-tone, var(--w-color-primary, #4f46e5));
}

.marquee-demo__vertical {
  height: 340px;
  mask-image: linear-gradient(to bottom, transparent, #000 8%, #000 92%, transparent);
}

.marquee-demo__card {
  width: 280px;
  padding: 14px;
  border: 1px solid var(--w-color-border, #e2e8f0);
  border-radius: var(--w-radius-lg, 12px);
  background: var(--w-color-surface-elevated, #ffffff);
  box-shadow: var(--w-shadow-xs, 0 1px 1px rgba(15, 23, 42, 0.04));
  white-space: normal;
}

.marquee-demo__card header {
  display: flex;
  align-items: center;
  gap: 10px;
}

.marquee-demo__avatar {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: var(--w-radius-full, 9999px);
  background: var(--marquee-demo-tone-soft, var(--w-color-primary-soft, rgba(79, 70, 229, 0.1)));
  color: var(--marquee-demo-tone, var(--w-color-primary, #4f46e5));
  font-size: var(--w-font-size-xs, 12px);
  font-weight: var(--w-font-weight-semibold, 600);
}

.marquee-demo__identity {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.marquee-demo__identity strong {
  font-size: var(--w-font-size-sm, 13px);
  font-weight: var(--w-font-weight-semibold, 600);
  line-height: 1.3;
}

.marquee-demo__identity small {
  color: var(--w-color-text-tertiary, #5b6678);
  font-size: var(--w-font-size-2xs, 11px);
  line-height: 1.4;
}

.marquee-demo__quote {
  margin: 10px 0 0;
  color: var(--w-color-text-secondary, #475569);
  font-size: var(--w-font-size-xs, 12px);
  line-height: 1.6;
}

.marquee-demo__stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 380px;
  overflow: hidden;
  border-radius: var(--w-radius-lg, 12px);
  background:
    radial-gradient(
      circle at 50% 0%,
      var(--w-color-primary-soft, rgba(79, 70, 229, 0.1)),
      transparent 62%
    ),
    var(--w-color-surface-subtle, #f1f5f9);
  perspective: 1200px;
}

.marquee-demo__wall {
  display: flex;
  gap: 16px;
  width: max-content;
  height: 100%;
  transform: rotateX(14deg) rotateY(-16deg) rotateZ(2deg) scale(0.85);
  transform-origin: center;
}

.marquee-demo__wall .w-marquee {
  width: 240px;
  height: 100%;
  mask-image: linear-gradient(to bottom, transparent, #000 10%, #000 90%, transparent);
}

.marquee-demo__card--stage {
  width: 240px;
}

.marquee-demo__chip[data-tone='primary'],
.marquee-demo__avatar[data-tone='primary'] {
  --marquee-demo-tone: var(--w-color-primary, #4f46e5);
  --marquee-demo-tone-soft: var(--w-color-primary-soft, rgba(79, 70, 229, 0.1));
}

.marquee-demo__chip[data-tone='success'],
.marquee-demo__avatar[data-tone='success'] {
  --marquee-demo-tone: var(--w-color-success, #047857);
  --marquee-demo-tone-soft: var(--w-color-success-soft, rgba(5, 150, 105, 0.11));
}

.marquee-demo__chip[data-tone='warning'],
.marquee-demo__avatar[data-tone='warning'] {
  --marquee-demo-tone: #92400e;
  --marquee-demo-tone-soft: var(--w-color-warning-soft, rgba(180, 83, 9, 0.12));
}

.marquee-demo__chip[data-tone='info'],
.marquee-demo__avatar[data-tone='info'] {
  --marquee-demo-tone: var(--w-color-info, #0369a1);
  --marquee-demo-tone-soft: var(--w-color-info-soft, rgba(3, 105, 161, 0.1));
}

.marquee-demo__chip[data-tone='danger'],
.marquee-demo__avatar[data-tone='danger'] {
  --marquee-demo-tone: #b91c1c;
  --marquee-demo-tone-soft: var(--w-color-danger-soft, rgba(220, 38, 38, 0.1));
}

[data-theme='dark'] .marquee-demo__chip[data-tone='primary'],
[data-theme='dark'] .marquee-demo__avatar[data-tone='primary'] {
  --marquee-demo-tone: #c7d2fe;
}

[data-theme='dark'] .marquee-demo__chip[data-tone='warning'],
[data-theme='dark'] .marquee-demo__avatar[data-tone='warning'] {
  --marquee-demo-tone: var(--w-color-warning, #fbbf24);
}

[data-theme='dark'] .marquee-demo__chip[data-tone='danger'],
[data-theme='dark'] .marquee-demo__avatar[data-tone='danger'] {
  --marquee-demo-tone: #fca5a5;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) .marquee-demo__chip[data-tone='primary'],
  :root:not([data-theme]) .marquee-demo__avatar[data-tone='primary'] {
    --marquee-demo-tone: #c7d2fe;
  }

  :root:not([data-theme]) .marquee-demo__chip[data-tone='warning'],
  :root:not([data-theme]) .marquee-demo__avatar[data-tone='warning'] {
    --marquee-demo-tone: var(--w-color-warning, #fbbf24);
  }

  :root:not([data-theme]) .marquee-demo__chip[data-tone='danger'],
  :root:not([data-theme]) .marquee-demo__avatar[data-tone='danger'] {
    --marquee-demo-tone: #fca5a5;
  }
}
</style>
