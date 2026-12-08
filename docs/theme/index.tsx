/** @jsxImportSource react */
import { useEffect } from 'react'
import { Content, useDark } from '@rspress/core/runtime'
import { Layout as BasicLayout } from '@rspress/core/theme-original'
import type { LayoutProps } from '@rspress/core/theme-original'
import { setTheme } from '../../playground/src/theme'
import './tokens.less'
import '../../playground/src/demo-internals.less'
import '../../playground/src/demo-styles.less'
import '../../playground/src/demos/sliding-highlight.less'
import './style.less'

export function Layout(props: LayoutProps) {
  const dark = useDark()

  useEffect(() => {
    setTheme(dark ? 'dark' : 'light')
  }, [dark])

  return (
    <BasicLayout
      {...props}
      afterFeatures={
        <>
          {props.afterFeatures}
          <div className="rp-doc home-body">
            <Content />
          </div>
        </>
      }
    />
  )
}

export * from '@rspress/core/theme-original'
