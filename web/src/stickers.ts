// 标签随普通私信保存。旧客户端也能读到含义，未知标签按原文显示。
const rolls = {
  salute: "收到啦",
  look: "还在吗",
  bargain: "求小刀",
  deal: "成交！",
  dash: "在路上",
  here: "我到了",
  hug: "谢谢啦",
  laugh: "哈哈哈",
  what: "啊？",
  sleep: "困了",
  cheer: "冲鸭",
  wave: "明天见",
} as const;
const ferris = {
  hello: "招手",
  love: "爱你",
  hooray: "欢呼",
  "side-eye": "斜眼",
  phew: "好险",
  sleepy: "打盹",
  "ship-it": "发货啦",
  joy: "笑翻",
  inspect: "仔细看看",
  freezing: "冻住",
  getaway: "先走啦",
  popcorn: "吃瓜",
  thanks: "感谢",
  "heart-eyes": "星星眼",
  dizzy: "头晕",
  cool: "酷",
  cry: "大哭",
  "mind-blown": "震惊",
  "party-horn": "庆祝",
  shrug: "摊手",
  moon: "登月",
  rocket: "起飞",
  astronaut: "宇航员",
};
const emoji = Array.from(
  "😂🥹😍😭🥺🥰😎😘😅🤯😱🤔🤩🤗😴😇🙃🤭🫠🥳🤪😡😤😮😔😏🤤😵😆😊😳👍👏🙌🙏💪👌🔥🎉💯💖💔💕✨👀🤝🚀",
);
export type Roll = keyof typeof rolls;
function pack<T extends Record<string, string>, P extends string>(name: P, labels: T) {
  return (Object.keys(labels) as (keyof T & string)[]).map((id) => ({
    id,
    pack: name,
    label: labels[id],
    tag: "[" + name + "·" + labels[id] + "]",
  }));
}
export const packs = {
  动图: emoji.map((label) => ({
    id: label.codePointAt(0)!.toString(16),
    pack: "动图" as const,
    label,
    tag: "[动图·" + label + "]",
  })),
  卷仔: pack("卷仔", rolls),
  小蟹: pack("小蟹", ferris),
};
export type Pack = keyof typeof packs;
export type StickerItem = (typeof packs)[Pack][number];
const byTag = new Map(
  Object.values(packs)
    .flat()
    .map((item) => [item.tag, item]),
);
export function readMessage(content: string) {
  const split = content.indexOf("\n");
  const sticker = byTag.get(split < 0 ? content : content.slice(0, split));
  return { sticker, caption: sticker ? (split < 0 ? "" : content.slice(split + 1)) : content };
}
