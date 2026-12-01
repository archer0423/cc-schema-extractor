import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

import type {
  CompBlock,
  CompEnterField,
  DataField,
  NodeBlock,
  NodeEnterField,
  NodeTree,
} from './typings';

/** 转大驼峰：foo-bar_baz → FooBarBaz */
export function toPascalCase(text: string): string {
  return text
    .replaceAll('-', '_')
    .split('_')
    .map((segment) => segment[0]?.toUpperCase() + segment.slice(1))
    .join('');
}

/** 生成指定缩进层级的空格串（每层两空格） */
export function indent(depth: number): string {
  return '  '.repeat(depth);
}

/** 将节点栈拼接为以 `/` 分隔的完整路径 */
export function buildNodePath(nodeStack: NodeBlock[]): string {
  return nodeStack.map((node) => node.name).join('/');
}

/** 是否为节点进入字段（cc.Node） */
export function isNodeEnterField(fieldType: string): boolean {
  return fieldType === 'cc.Node';
}

/** 是否为节点退出字段（cc.PrefabInfo） */
export function isNodeExitField(fieldType: string): boolean {
  return fieldType === 'cc.PrefabInfo';
}

/** 是否为组件进入字段（同时含 node/__prefab/_enabled 三个特征字段） */
export function isCompEnterField(field: DataField): boolean {
  return 'node' in field && '__prefab' in field && '_enabled' in field;
}

/** 是否为组件退出字段（cc.CompPrefabInfo） */
export function isCompExitField(fieldType: string): boolean {
  return fieldType === 'cc.CompPrefabInfo';
}

/**
 * 由节点进入字段创建节点块。
 * 普通节点带名称/子节点/组件引用；嵌套预制体节点（无 _name）以 `$uuid$` 占位。
 */
export function createNodeBlock(field: NodeEnterField): NodeBlock {
  if ('_name' in field && '_id' in field) {
    return {
      name: field._name!,
      children: field._children!.map((child) => child.__id__),
      components: field._components!.map((component) => component.__id__),
      prefabId: field._prefab!.__id__,
      parentId: field._parent?.__id__ ?? 0,
      enter: field,
      exit: null,
    };
  } else {
    return {
      name: '$uuid$',
      children: [],
      components: [],
      prefabId: field._prefab!.__id__,
      parentId: field._parent?.__id__ ?? 0,
      enter: field,
      exit: null,
    };
  }
}

/** 由组件进入字段创建组件块（组件类型即 __type__） */
export function createCompBlock(field: CompEnterField): CompBlock {
  return { name: field.__type__, nodeId: field.node.__id__, prefabId: field.__prefab.__id__ };
}

/**
 * 将 source 子树合并进 target 中匹配 `^<source.uuid>` 的占位节点。
 * 占位路径改写为 source 名称，并把 source 的子路径挂载到占位父路径之下。
 */
export function mergeTree(target: NodeTree, source: NodeTree): void {
  for (const nodePath in target.tree) {
    if (nodePath.indexOf('^') > -1) {
      const pathSegments = nodePath.split('/');
      const nestedUuid = pathSegments[pathSegments.length - 1]?.slice(1);
      if (nestedUuid === source.uuid) {
        pathSegments.splice(-1, 1);
        const parentPath = pathSegments.join('/');
        const mergedPath = pathSegments.concat(source.name).join('/');
        target.tree[mergedPath] = target.tree[nodePath]!;
        delete target.tree[nodePath];
        for (const childPath in source.tree) {
          const mergedChildPath = `${parentPath}/${childPath}`;
          target.tree[mergedChildPath] = source.tree[childPath]!;
        }
      }
    }
  }
}

/** 判断相对路径是否不在排除名单中（可导出） */
export function isExportable(relativePath: string, excludes: string[]): boolean {
  return !excludes.some((dir) => relativePath.startsWith(dir));
}

/**
 * 递归遍历目录，对每个 `.prefab` 文件调用 handle。
 * 返回当前目录的条目列表。
 */
export async function walk(
  root: string,
  handle: (filepath: string) => Promise<void>,
): Promise<string[]> {
  const entries = await readdir(root);
  for (const entry of entries) {
    const filepath = join(root, entry);
    const entryStat = await stat(filepath);
    if (entryStat.isDirectory()) {
      await walk(filepath, handle);
    } else {
      if (entry.endsWith('.prefab')) {
        await handle(filepath);
      }
    }
  }
  return entries;
}