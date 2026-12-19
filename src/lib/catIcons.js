/**
 * 分类 → 线性图标（lucide）。
 * 阿福风要求图标统一线性、统一 stroke，所以全站共用这一份映射，
 * 不在各组件里各写一套，避免同一个分类在不同页面出现不同图形。
 */
import {
  ListOrdered,
  Boxes,
  Grid3x3,
  Type,
  GitBranch,
  Share2,
  Search,
  ArrowUpDown,
  LayoutGrid,
} from 'lucide-vue-next'

export const CAT_ICON = {
  list: ListOrdered,
  stack: Boxes,
  array: Grid3x3,
  string: Type,
  tree: GitBranch,
  graph: Share2,
  search: Search,
  sort: ArrowUpDown,
}

export const catIcon = (id) => CAT_ICON[id] || LayoutGrid
