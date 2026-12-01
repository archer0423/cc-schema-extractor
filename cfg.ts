/*******************************************
 * ██╗  ██╗ ██╗   ██╗      ██╗  ██████╗
 * ██║  ██║ ██║   ██║      ██║ ██╔═══██╗
 * ███████║ ██║   ██║      ██║ ██║   ██║
 * ██╔══██║ ██║   ██║ ██   ██║ ██║   ██║
 * ██║  ██║ ╚██████╔╝ ╚█████╔╝ ╚██████╔╝
 * ╚═╝  ╚═╝  ╚═════╝   ╚════╝   ╚═════╝
 * Copyright (c) 2026 archer0423
 *******************************************/

/** 项目资源目录 */
export const ROOT = '../../assets/';

/** 调试开关：开启后输出解析树与缓存快照 */
export const DEBUG = false;

/** 预制体排除目录（此名单中的预制体不会被解析） */
export const EXCLUDES = ['res/resources'];

/** SCHEMA 放置目录 */
export const SCHEMA = 'src/schema';

/** 组件别名映射 */
export const MAPPINGS = {
  txt: 'cc.Label',
  img: 'cc.Sprite',
  uit: 'cc.UITransform',
  wid: 'cc.Widget',
  btn: 'cc.Button',
  scv: 'cc.ScrollView',
  scb: 'cc.ScrollBar',
  pgv: 'cc.PageView',
  rtxt: 'cc.RichText',
  skel: 'sp.Skeleton',
  dgb: 'dragonBones.ArmatureDisplay',
  audio: 'cc.AudioSource',
  video: 'cc.VideoPlayer',
  web: 'cc.WebView',
  ani: 'cc.Animation',
  partcle: 'cc.ParticleSystem2D',
  mask: 'cc.Mask',
  tdm: 'cc.TiledMap',
  gps: 'cc.Graphics',
  cvs: 'cc.Canvas',
  cam: 'cc.Camera',
  edit: 'cc.EditBox',
  layout: 'cc.Layout',
  bar: 'cc.ProgressBar',
  slider: 'cc.Slider',
  tog: 'cc.Toggle',
  togc: 'cc.ToggleContainer',
};

/** SCHEMA 模板 */
export const TEMPLATE = `/*******************************************
 * ██╗  ██╗ ██╗   ██╗      ██╗  ██████╗
 * ██║  ██║ ██║   ██║      ██║ ██╔═══██╗
 * ███████║ ██║   ██║      ██║ ██║   ██║
 * ██╔══██║ ██║   ██║ ██   ██║ ██║   ██║
 * ██║  ██║ ╚██████╔╝ ╚█████╔╝ ╚██████╔╝
 * ╚═╝  ╚═╝  ╚═════╝   ╚════╝   ╚═════╝
 * Copyright (c) 2026 archer0423
 * 
 * This script was automatically generated.
 *******************************************/`;
