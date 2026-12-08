import { createApp, defineComponent, h } from 'vue'
import type { Component } from 'vue'
import { ConfigProvider, theme as antTheme } from 'antdv-next'
import zhCN from 'antdv-next/locale/zh_CN'
import { theme as docsTheme } from '../../playground/src/theme'

function getAntTokens(isDark: boolean) {
  return {
    colorPrimary: isDark ? '#8b86fb' : '#5a54f9',
    colorPrimaryHover: isDark ? '#9792fb' : '#514ce0',
    colorPrimaryActive: isDark ? '#a09cfc' : '#4a45cc',
    colorError: isDark ? '#f87171' : '#b91c1c',
    colorWarning: isDark ? '#fbbf24' : '#92400e',
    colorSuccess: isDark ? '#34d399' : '#047857',
    colorInfo: isDark ? '#38bdf8' : '#0369a1',
    colorTextLightSolid: isDark ? '#0f172a' : '#ffffff',
    borderRadius: 8,
    borderRadiusLG: 12,
    controlHeight: 36,
    fontFamily: 'var(--w-font-family)',
    motionDurationFast: '0.12s',
    motionDurationMid: '0.22s',
    motionDurationSlow: '0.4s',
  }
}

export function mountVueDemo(container: HTMLElement, demoComponent: Component): () => void {
  const Root = defineComponent({
    name: 'WuhuVueDemoHost',
    setup() {
      return () => {
        const isDark = docsTheme.value === 'dark'
        return h(
          ConfigProvider,
          {
            locale: zhCN,
            theme: {
              algorithm: isDark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
              token: getAntTokens(isDark),
            },
          },
          { default: () => h(demoComponent) },
        )
      }
    },
  })

  const app = createApp(Root)
  app.mount(container)

  return () => {
    app.unmount()
  }
}
