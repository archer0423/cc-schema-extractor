import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, relative } from 'node:path';

import { DEBUG, EXCLUDES, MAPPINGS, ROOT, SCHEMA, TEMPLATE } from './cfg';

import type {
  CompBlock,
  CompEnterField,
  DataField,
  NodeBlock,
  NodeEnterField,
  NodeExitField,
  NodeTree,
  PrefabMetaData,
} from './typings';

import {
  buildNodePath,
  createCompBlock,
  createNodeBlock,
  indent,
  isCompEnterField,
  isCompExitField,
  isExportable,
  isNodeEnterField,
  isNodeExitField,
  mergeTree,
  toPascalCase,
  walk,
} from './utils';

/**
 * 预制体 Schema 提取器。
 *
 * 将解析状态（缓存、待合并列表）收敛为实例字段，对外暴露 run 编排流程，
 * 避免模块级全局耦合；纯逻辑函数集中在 utils.ts，便于复用与测试。
 */
export class SchemaExtractor {
  /** 已解析的预制体缓存：uuid → NodeTree */
  private readonly nodeTreeCache: Record<string, NodeTree> = {};

  /** 含嵌套预制体占位、需在合并阶段展开的子树 */
  private readonly pendingMergeTrees: NodeTree[] = [];

  /** 归一化后的排除目录（相对资源根） */
  private readonly excludes: string[];

  constructor(
    private readonly root: string = ROOT,
    private readonly schemaDir: string = SCHEMA,
    excludes: string[] = EXCLUDES,
    private readonly mappings: Record<string, string> = MAPPINGS,
  ) {
    this.excludes = excludes.map((dir) => relative(root, join(root, dir)));
  }

  /** 入口：遍历资源 → 合并嵌套 → 生成 Schema */
  async run(): Promise<void> {
    await walk(this.root, (filepath) => this.loadToParse(filepath));
    this.merge();
    await this.export();
  }

  /** 读取 `.prefab` 及其 `.meta`，解析 JSON 后交由 parse 处理 */
  private async loadToParse(filepath: string): Promise<void> {
    const relativePath = relative(this.root, filepath);
    const metaPath = filepath + '.meta';
    console.log('正在解析: ' + relativePath);
    const metaText = await readFile(metaPath, { encoding: 'utf8' });
    const prefabText = await readFile(filepath, { encoding: 'utf8' });
    const metadata = JSON.parse(metaText) as PrefabMetaData;
    const prefabData = JSON.parse(prefabText) as DataField[];
    this.parse(relativePath, metadata, prefabData);
  }

  /**
   * 解析单个预制体的扁平序列化数据，重建节点/组件树。
   *
   * 通过「进入/退出」双栈扫描：cc.Node 入栈、cc.PrefabInfo 出栈；
   * 组件同理。嵌套预制体节点先以 `$uuid$` 占位，退出时改写为 `^<uuid>`
   * 并标记为待合并。结果写入 nodeTreeCache，含占位者额外记入 pendingMergeTrees。
   */
  private parse(relativePath: string, metadata: PrefabMetaData, fields: DataField[]): void {
    let hasNestedPrefab = false;
    const nodeTree: NodeTree = {
      file: relativePath,
      uuid: metadata.uuid,
      name: metadata.userData.syncNodeName,
      tree: {},
    };
    const nodeStack: NodeBlock[] = [];
    const compStack: CompBlock[] = [];
    const layout: { block: NodeBlock | CompBlock; depth: number; type: 'node' | 'comp' }[] = [];
    for (const field of fields) {
      const fieldType = field.__type__;
      if (isNodeEnterField(fieldType)) {
        const nodeBlock = createNodeBlock(field as NodeEnterField);
        nodeStack.push(nodeBlock);
        layout.push({ block: nodeBlock, depth: nodeStack.length, type: 'node' });
        const nodePath = buildNodePath(nodeStack);
        nodeTree.tree[nodePath] = [];
      } else if (isNodeExitField(fieldType)) {
        const nodeBlock = nodeStack.pop()!;
        const parentPath = buildNodePath(nodeStack);
        if (nodeBlock.name === '$uuid$') {
          const nestedUuid = (field as NodeExitField).asset.__uuid__!;
          nodeBlock.name = `^${nestedUuid}`;
          const placeholderPath = `${parentPath}/$uuid$`;
          const nestedPath = `${parentPath}/${nodeBlock.name}`;
          nodeTree.tree[nestedPath] = nodeTree.tree[placeholderPath]!;
          delete nodeTree.tree[placeholderPath];
          hasNestedPrefab = true;
        }
      } else if (isCompEnterField(field)) {
        const compBlock = createCompBlock(field as CompEnterField);
        compStack.push(compBlock);
        layout.push({ block: compBlock, depth: nodeStack.length + 1, type: 'comp' });
      } else if (isCompExitField(fieldType)) {
        const compBlock = compStack.pop()!;
        const nodePath = buildNodePath(nodeStack);
        nodeTree.tree[nodePath]?.push(compBlock.name);
      }
    }

    if (DEBUG) {
      console.log(
        layout
          .map(
            (entry) =>
              `${indent(entry.depth)}${entry.type === 'node' ? '-' : '·'} ${entry.block.name}`,
          )
          .join('\n'),
      );
    }

    if (hasNestedPrefab) {
      this.pendingMergeTrees.push(nodeTree);
    }

    this.nodeTreeCache[nodeTree.uuid] = nodeTree;
  }

  /** 合并阶段：将所有待展开子树按 uuid 匹配合并进对应占位节点 */
  private merge(): void {
    for (const pendingTree of this.pendingMergeTrees) {
      for (const uuid in this.nodeTreeCache) {
        const cachedTree = this.nodeTreeCache[uuid]!;
        if (cachedTree !== pendingTree) {
          mergeTree(pendingTree, cachedTree);
        }
      }
    }

    if (DEBUG) {
      console.dir(this.nodeTreeCache, { depth: 5 });
    }
  }

  /** 导出阶段：遍历缓存，对未被排除的预制体生成 Schema 代码 */
  private async export(): Promise<void> {
    for (const uuid in this.nodeTreeCache) {
      const cachedTree = this.nodeTreeCache[uuid]!;
      if (isExportable(cachedTree.file, this.excludes)) {
        await this.generateScheme(cachedTree);
      }
    }
  }

  /**
   * 为单个预制体生成 Schema 代码文件。
   *
   * 从 tree 中筛选含 `,` 的节点路径（节点名,组件别名...），按 mappings
   * 解析组件真实类型，产出 `XxxSchema` 接口与 `XXX_SCHEMA` 常量，
   * 写入 schemaDir/<base>.ts。
   */
  private async generateScheme(nodeTree: NodeTree): Promise<void> {
    console.log('生成接口: ' + nodeTree.file);
    const schema: Record<string, [string, string]> = {};
    const { tree } = nodeTree;
    for (const nodePath in tree) {
      if (nodePath.indexOf(',') > -1) {
        const components = tree[nodePath]!;
        const pathSegments = nodePath.split('/');
        const nameParts = pathSegments[pathSegments.length - 1]!.split(',');

        const nodeDir = pathSegments.slice(1).join('/');
        const nodeName = toPascalCase(nameParts[0]!);
        const componentAliases = nameParts.slice(1);
        if (componentAliases[0] === '') {
          const nodeField = `n${nodeName}`;
          schema[nodeField] = [nodeDir, 'Node'];
          continue;
        }

        // 导出组件
        for (const alias of componentAliases) {
          const memberKey = alias + nodeName;
          const componentType = this.mappings[alias];
          if (!componentType) {
            console.error(`  组件未匹配: ${nodeDir}#${memberKey}`);
          } else if (components.includes(componentType)) {
            schema[memberKey] = [nodeDir, componentType];
          }
        }
      }
    }

    const componentTypes = new Set<string>();
    const fileBase = basename(nodeTree.file).split('.')[0]!;
    const className = toPascalCase(fileBase);
    const interfaceLines: string[] = [];
    const schemaLines: string[] = [];
    for (const memberKey in schema) {
      const [nodeDir, componentType] = schema[memberKey]!;
      let typeName = componentType;
      const typeSegments = componentType.split('.')!;
      if (typeSegments[0] === 'cc') {
        typeName = typeSegments[1]!;
        componentTypes.add(typeName);
      } else {
        componentTypes.add(componentType);
      }
      interfaceLines.push(`  ${memberKey}: ${typeName};`);
      schemaLines.push(`  ${memberKey}: ['${nodeDir}', ${typeName}],`);
    }

    interfaceLines.sort();
    interfaceLines.push('}');
    interfaceLines.unshift(`export interface ${className}Schema {`);
    schemaLines.sort();
    schemaLines.push('};');
    schemaLines.unshift(`export const ${className.toUpperCase()}_SCHEMA = {`);

    const content = [
      TEMPLATE,
      'import { ' + [...componentTypes].sort().join(', ') + ` } from 'cc';`,
      interfaceLines.join('\n'),
      schemaLines.join('\n'),
    ].join('\n\n');

    const outputDir = join(this.root, this.schemaDir);
    if (!existsSync(outputDir)) {
      await mkdir(outputDir, { recursive: true });
    }
    await writeFile(join(outputDir, fileBase + '.ts'), content, { encoding: 'utf8' });
  }
}

/** 入口：使用默认配置运行提取器 */
new SchemaExtractor().run();