/** @jsxImportSource react */
import { useMemo, useState } from 'react'
import { Link } from '@rspress/core/theme'
import { componentCategories, componentMetas } from '../../playground/src/docs/component-meta'

const allGroups = componentCategories.map((category) => ({
  ...category,
  items: componentMetas.filter((meta) => meta.category === category.id),
}))

export function HomeCatalog() {
  const [activeCategory, setActiveCategory] = useState<string>('all')
  const [query, setQuery] = useState('')

  const filteredGroups = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return allGroups
      .filter((group) => activeCategory === 'all' || group.id === activeCategory)
      .map((group) => ({
        ...group,
        items: keyword
          ? group.items.filter((item) => {
              const haystack =
                `${item.name} ${item.title} ${item.summary} ${item.packageName} ${item.tags.join(' ')}`.toLowerCase()
              return haystack.includes(keyword)
            })
          : group.items,
      }))
      .filter((group) => group.items.length > 0)
  }, [activeCategory, query])

  const visibleCount = useMemo(
    () => filteredGroups.reduce((sum, group) => sum + group.items.length, 0),
    [filteredGroups],
  )

  return (
    <section className="home-catalog" aria-labelledby="home-catalog-title">
      <div className="home-catalog__header">
        <div className="home-catalog__heading">
          <h2 id="home-catalog-title">组件目录</h2>
          <p>共 {componentMetas.length} 个独立组件包，按需安装，互不耦合。</p>
        </div>
      </div>

      <div className="home-catalog__controls">
        <div className="home-catalog__tabs" role="tablist" aria-label="组件分类筛选">
          <button
            type="button"
            role="tab"
            aria-selected={activeCategory === 'all'}
            className={`home-catalog__tab${activeCategory === 'all' ? ' is-active' : ''}`}
            onClick={() => setActiveCategory('all')}
          >
            <span>全部</span>
            <span className="home-catalog__tab-count">{componentMetas.length}</span>
          </button>
          {allGroups.map((group) => (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === group.id}
              className={`home-catalog__tab${activeCategory === group.id ? ' is-active' : ''}`}
              onClick={() => setActiveCategory(group.id)}
            >
              <span>{group.title}</span>
              <span className="home-catalog__tab-count">{group.items.length}</span>
            </button>
          ))}
        </div>

        <div className="home-catalog__search">
          <svg
            className="home-catalog__search-icon"
            viewBox="0 0 16 16"
            width="14"
            height="14"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="m10.8 10.8 3 3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="筛选组件名或功能…"
            aria-label="筛选组件"
            className="home-catalog__search-input"
          />
          {query && (
            <button
              type="button"
              className="home-catalog__search-clear"
              onClick={() => setQuery('')}
              aria-label="清空筛选"
            >
              <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                <path
                  d="m4 4 8 8M12 4l-8 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>
      </div>

      {visibleCount === 0 ? (
        <div className="home-catalog__empty" role="status" aria-live="polite">
          <div>没有找到匹配 “{query}” 的组件</div>
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setActiveCategory('all')
            }}
          >
            重置筛选
          </button>
        </div>
      ) : (
        filteredGroups.map((group) => (
          <div key={group.id} className="home-catalog__group">
            <div className="home-catalog__group-head">
              <h3>
                {group.title}
                <span className="home-catalog__count">{group.items.length}</span>
              </h3>
              <p>{group.description}</p>
            </div>
            <div className="home-catalog__grid">
              {group.items.map((item) => (
                <Link
                  key={item.slug}
                  className="home-catalog__card"
                  href={`/components/${item.slug}`}
                >
                  <div className="home-catalog__card-head">
                    <span className="home-catalog__card-name">{item.name}</span>
                    <span className="home-catalog__card-title">{item.title}</span>
                  </div>
                  <p className="home-catalog__card-summary">{item.summary}</p>
                  <span className="home-catalog__card-pkg">{item.packageName}</span>
                </Link>
              ))}
            </div>
          </div>
        ))
      )}
    </section>
  )
}
