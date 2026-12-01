/** 预制体根字段（cc.Prefab），data 指向根节点 */
export interface PrefabField {
  __type__: 'cc.Prefab';
  _name: string;
  _native: string;
  data: { __id__: number };
}

/** 节点进入字段（cc.Node）；嵌套预制体占位节点无 _name */
export interface NodeEnterField {
  __type__: 'cc.Node';
  _name?: string;
  _parent?: { __id__: number } | null;
  _children?: { __id__: number }[];
  _active?: boolean;
  _components?: { __id__: number }[];
  _prefab: { __id__: number };
}

/** 节点退出字段（cc.PrefabInfo），asset.__uuid__ 标识嵌套预制体来源 */
export interface NodeExitField {
  __type__: 'cc.PrefabInfo';
  root: { __id__: number };
  asset: { __id__?: number; __uuid__?: string; __expectedType__?: 'cc.Prefab' };
  fileId: string;
  instance: { __id__: number } | null;
  targetOverrides: null;
  nestedPrefabInstanceRoots: null;
}

/** 组件进入字段；node 指向所属节点，__prefab 指向预制体信息 */
export interface CompEnterField {
  __type__: string;
  _name: string;
  node: { __id__: number };
  _enabled: boolean;
  __prefab: { __id__: number };
  _id: string;
}

/** 组件退出字段（cc.CompPrefabInfo） */
export interface CompExitField {
  __type__: 'cc.CompPrefabInfo';
  fileId: string;
}

/** 其它未识别字段（宽松兜底，允许任意扩展字段） */
export interface OtherField {
  __type__: string;
  [key: string]: any;
}

/** 预制体序列化数据中的单个字段 */
export type DataField =
  | PrefabField
  | NodeEnterField
  | CompEnterField
  | CompExitField
  | NodeExitField
  | OtherField;

/** 解析过程中的节点块 */
export interface NodeBlock {
  /** 节点名称（嵌套预制体占位为 `$uuid$`） */
  name: string;
  /** 子节点 id 列表 */
  children: number[];
  /** 组件 id 列表 */
  components: number[];
  /** 所属预制体信息 id（_prefab.__id__） */
  prefabId: number;
  /** 父节点 id（无父节点为 0） */
  parentId: number;
  /** 原始进入字段 */
  enter: NodeEnterField;
  /** 对应退出字段（未闭合时为 null） */
  exit: NodeExitField | null;
}

/** 解析过程中的组件块 */
export interface CompBlock {
  /** 组件类型（__type__） */
  name: string;
  /** 所属节点 id（node.__id__） */
  nodeId: number;
  /** 所属预制体信息 id（__prefab.__id__） */
  prefabId: number;
}

/** 单个节点路径对应的组件类型列表 */
export type NodeItem = string[];

/** 单个预制体解析结果 */
export interface NodeTree {
  /** 同步节点名（userData.syncNodeName） */
  name: string;
  /** 预制体 uuid */
  uuid: string;
  /** 相对资源根目录的文件路径 */
  file: string;
  /** 节点路径 → 组件类型列表 */
  tree: Record<string, NodeItem>;
}

/** 预制体 `.meta` 元数据 */
export interface PrefabMetaData {
  ver: string;
  importer: 'prefab';
  imported: boolean;
  uuid: string;
  files: string[];
  subMetas: Record<string, any>;
  userData: {
    syncNodeName: string;
    [k: string]: any;
  };
}