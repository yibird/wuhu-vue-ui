# @wuhu-vue-ui/marquee

Seamless infinite marquee for Vue 3 with horizontal, vertical and reverse scrolling.

Wuhu Vue UI 组件库的一部分。

## 安装

```bash
pnpm add @wuhu-vue-ui/marquee
# 或
npm install @wuhu-vue-ui/marquee
```

## 使用

```ts
import { Marquee } from '@wuhu-vue-ui/marquee'
```

```vue
<Marquee direction="up" :duration="24" :gap="12" pause-on-hover>
  <article v-for="item in items" :key="item.id">{{ item.title }}</article>
</Marquee>
```

浏览器入口会自动引入样式；也可以单独引入 `@wuhu-vue-ui/marquee/style.css`。

完整文档与示例：[docs/components/marquee.md](https://github.com/yibird/wuhu-vue-ui/blob/master/docs/components/marquee.md)

## License

MIT
