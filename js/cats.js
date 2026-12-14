/* Cat atlas dataset.
   Every cat is drawn procedurally from these palettes, so adding a cat = adding an object here. */

export const CATS = [
  {
    id: 'black',
    name: { en: 'Black Cat', zh: '黑猫' },
    coatLabel: { en: 'Solid black · short', zh: '纯黑 · 短毛' },
    pattern: 'solid',
    fluff: 0.12,
    palette: {
      base: '#2f2733', shade: '#231d27', light: '#453a4c',
      belly: '#3a3140', marking: '#1b161f', nose: '#6f5560', ear: '#7d5a63',
      eye: '#f2b64b'
    },
    personality: { energy: 0.55, vocal: 0.5, shy: 0.85, purr: 0.7 },
    meow: 330,
    note: {
      en: 'A black coat is one colour from nose to tail, but strong light often reveals faint rust-brown ghost tabby markings.',
      zh: '全身同一个颜色，但在强光下常能看到淡淡的锈褐色"幽灵虎斑"。'
    }
  },
  {
    id: 'orange',
    name: { en: 'Orange Tabby', zh: '橘猫' },
    coatLabel: { en: 'Orange with tabby markings · short', zh: '橘色虎斑 · 短毛' },
    pattern: 'mackerel',
    fluff: 0.18,
    palette: {
      base: '#e59a58', shade: '#c9783c', light: '#f2b87c',
      belly: '#f6d4ae', marking: '#b8642c', nose: '#d98b81', ear: '#e8a191',
      eye: '#c9a13c'
    },
    personality: { energy: 0.9, vocal: 0.8, shy: 0.3, purr: 0.9 },
    meow: 420,
    note: {
      en: 'Registries call this colour "red". Thin parallel stripes make a mackerel tabby; wide swirls are a classic tabby.',
      zh: '猫协把这颜色称为"红色"。细密的平行条纹是鲭鱼虎斑，宽大的漩涡纹是经典虎斑。'
    }
  },
  {
    id: 'calico',
    name: { en: 'Calico', zh: '三花猫' },
    coatLabel: { en: 'Black, orange and white · short', zh: '黑、橘、白 · 短毛' },
    pattern: 'calico',
    fluff: 0.2,
    palette: {
      base: '#f7f1e7', shade: '#e4d8c8', light: '#fffaf3',
      belly: '#fffaf3', marking: '#33272c', nose: '#e6a3a0', ear: '#efb3ae',
      eye: '#c9a13c', patchA: '#df8b45', patchB: '#2e2630'
    },
    personality: { energy: 0.65, vocal: 0.55, shy: 0.55, purr: 0.8 },
    meow: 460,
    note: {
      en: 'Look for separate orange and black patches on white. If the patches are blue-grey and cream, it is a dilute calico.',
      zh: '找白底上彼此分开的橘斑与黑斑；若斑块是蓝灰与奶油色，那就是淡色三花。'
    }
  },
  {
    id: 'white',
    name: { en: 'White Cat', zh: '白猫' },
    coatLabel: { en: 'Solid white · short', zh: '纯白 · 短毛' },
    pattern: 'solid',
    fluff: 0.3,
    palette: {
      base: '#faf5ee', shade: '#e7dfd4', light: '#ffffff',
      belly: '#ffffff', marking: '#ded4c8', nose: '#eda9a4', ear: '#f0b7b0',
      eye: '#79b6cf'
    },
    personality: { energy: 0.5, vocal: 0.35, shy: 0.7, purr: 0.6 },
    meow: 380,
    note: {
      en: 'A colour patch on a white kitten’s head often fades with age. The dominant white gene can mask any underlying coat.',
      zh: '白猫幼猫头顶的小色块常会随成长淡去；显性白基因能掩盖底层的真实毛色。'
    }
  },
  {
    id: 'silver',
    name: { en: 'Silver Tabby', zh: '银虎斑' },
    coatLabel: { en: 'Black markings on pale silver · short', zh: '银底黑纹 · 短毛' },
    pattern: 'mackerel',
    fluff: 0.16,
    palette: {
      base: '#cbd2d6', shade: '#aeb6bc', light: '#e6ebee',
      belly: '#eef2f4', marking: '#4d565f', nose: '#b98d92', ear: '#d3a3a8',
      eye: '#8fbb63'
    },
    personality: { energy: 0.75, vocal: 0.45, shy: 0.5, purr: 0.85 },
    meow: 400,
    note: {
      en: 'Dark stripes and swirls stand out sharply against pale silver. The pattern can also break into spots.',
      zh: '深色条纹与漩涡在浅银底色上格外分明，斑纹也可能断成斑点。'
    }
  },
  {
    id: 'tuxedo',
    name: { en: 'Tuxedo', zh: '燕尾服猫' },
    coatLabel: { en: 'Black and white bicolor · short', zh: '黑白双色 · 短毛' },
    pattern: 'tuxedo',
    fluff: 0.14,
    palette: {
      base: '#2b2430', shade: '#1f1a24', light: '#3d3443',
      belly: '#fdf8f1', marking: '#171320', nose: '#6f5560', ear: '#7d5a63',
      eye: '#a8c96a'
    },
    personality: { energy: 0.7, vocal: 0.7, shy: 0.45, purr: 0.75 },
    meow: 440,
    note: {
      en: 'The white chest bib is what gives a tuxedo its dressed-up look; white chins and socks are common too.',
      zh: '胸前的白色"衬衫"让燕尾服猫显得一本正经，白下巴和白袜子也很常见。'
    }
  },
  {
    id: 'tortie',
    name: { en: 'Tortoiseshell', zh: '玳瑁猫' },
    coatLabel: { en: 'Mottled black and orange · short', zh: '黑橘斑驳 · 短毛' },
    pattern: 'tortie',
    fluff: 0.18,
    palette: {
      base: '#7d5747', shade: '#63443a', light: '#9a6f5b',
      belly: '#9a6f5b', marking: '#2b2024', nose: '#c08a86', ear: '#b88a83',
      eye: '#d0a63f', patchA: '#c9713a', patchB: '#241c22'
    },
    personality: { energy: 0.6, vocal: 0.75, shy: 0.6, purr: 0.7 },
    meow: 500,
    note: {
      en: 'Flecks and patches of orange mixed into dark fur. Add tabby stripes and the cat is called a torbie.',
      zh: '深色毛里混着橘色斑点和碎块；若再混入虎斑条纹，就称为"玳瑁虎斑"。'
    }
  },
  {
    id: 'blue',
    name: { en: 'Blue-Gray', zh: '蓝猫' },
    coatLabel: { en: 'Solid blue-grey · short', zh: '纯蓝灰 · 短毛' },
    pattern: 'solid',
    fluff: 0.14,
    palette: {
      base: '#8e99a6', shade: '#77828f', light: '#a9b3bf',
      belly: '#a5aeb9', marking: '#6b7480', nose: '#9a8790', ear: '#a08a92',
      eye: '#e0a83e'
    },
    personality: { energy: 0.45, vocal: 0.3, shy: 0.6, purr: 0.9 },
    meow: 290,
    note: {
      en: 'The "blue" of the cat world is this soft grey, produced by a gene that dilutes black pigment.',
      zh: '猫界的"蓝色"就是这种柔和的灰，由稀释黑色素的基因形成。'
    }
  },
  {
    id: 'brown',
    name: { en: 'Brown Tabby', zh: '褐虎斑' },
    coatLabel: { en: 'Warm brown with tabby markings · short', zh: '暖褐虎斑 · 短毛' },
    pattern: 'mackerel',
    fluff: 0.2,
    palette: {
      base: '#b58552', shade: '#96693c', light: '#cfaa7c',
      belly: '#e5cfae', marking: '#5e4429', nose: '#c08a7d', ear: '#c39484',
      eye: '#bda151'
    },
    personality: { energy: 0.8, vocal: 0.6, shy: 0.4, purr: 0.85 },
    meow: 430,
    note: {
      en: 'Warm brown fur, rings on the tail and the tabby "M" on the forehead are the classic signatures.',
      zh: '暖褐色被毛、尾巴上的环纹和额头的"M"字纹是经典标志。'
    }
  },
  {
    id: 'siamese',
    name: { en: 'Siamese', zh: '暹罗猫' },
    coatLabel: { en: 'Fine colorpoint coat', zh: '细密重点色' },
    pattern: 'point',
    fluff: 0.05,
    palette: {
      base: '#f3e7d6', shade: '#e2d3bd', light: '#fdf6ea',
      belly: '#fdf6ea', marking: '#5c4a49', nose: '#b58a91', ear: '#c09a9f',
      eye: '#7ab7d6'
    },
    personality: { energy: 0.85, vocal: 1.0, shy: 0.35, purr: 0.75 },
    meow: 560,
    note: {
      en: 'Dark fur on face, ears, feet and tail is the colorpoint look. Siamese are famously vocal with a wide range of sounds.',
      zh: '脸、耳、四肢和尾巴的深色就是"重点色"。暹罗以话多、叫声变化丰富闻名。'
    }
  },
  {
    id: 'ragdoll',
    name: { en: 'Ragdoll', zh: '布偶猫' },
    coatLabel: { en: 'Silky semi-long colorpoint', zh: '丝滑半长重点色' },
    pattern: 'point',
    fluff: 0.78,
    palette: {
      base: '#f6ecdf', shade: '#e6d8c6', light: '#fffaf1',
      belly: '#fffaf1', marking: '#7c6874', nose: '#c49aa2', ear: '#cfa6ae',
      eye: '#6fa8d6'
    },
    personality: { energy: 0.4, vocal: 0.3, shy: 0.3, purr: 0.95 },
    meow: 360,
    note: {
      en: 'Blue eyes and darker ears and tail. The coat can be colorpoint, mitted or bicolor depending on where the white sits.',
      zh: '蓝眼睛，耳朵与尾巴颜色更深。依白色的位置可分为重点色、手套色与双色。'
    }
  },
  {
    id: 'siberian',
    name: { en: 'Siberian', zh: '西伯利亚猫' },
    coatLabel: { en: 'Dense long triple coat', zh: '浓密三层长毛' },
    pattern: 'mackerel',
    fluff: 1.0,
    palette: {
      base: '#b09272', shade: '#94795c', light: '#cbb193',
      belly: '#e3d4bd', marking: '#6b543c', nose: '#bb8b85', ear: '#c09696',
      eye: '#b6a95a'
    },
    personality: { energy: 0.55, vocal: 0.4, shy: 0.5, purr: 1.0 },
    meow: 320,
    note: {
      en: 'Thick fur around the neck and a rounded face. In winter the dense triple coat looks even fuller.',
      zh: '颈部厚厚的毛领与圆润的脸。冬天三层被毛会显得更蓬松。'
    }
  },
  {
    id: 'norwegian',
    name: { en: 'Norwegian Forest Cat', zh: '挪威森林猫' },
    coatLabel: { en: 'Semi-long double coat', zh: '半长双层被毛' },
    pattern: 'mackerel',
    fluff: 0.9,
    palette: {
      base: '#a89880', shade: '#8a7b65', light: '#c4b6a0',
      belly: '#ddd2c1', marking: '#5f5544', nose: '#a78a8c', ear: '#ac9094',
      eye: '#8fb36a'
    },
    personality: { energy: 0.65, vocal: 0.5, shy: 0.55, purr: 0.8 },
    meow: 340,
    note: {
      en: 'A triangular face with a thick winter ruff. Long water-resistant guard hairs sit over a dense undercoat.',
      zh: '三角形的脸与冬季厚实的颈毛。防水的外层长毛覆盖在致密的底绒之上。'
    }
  }
];

export const CAT_MAP = new Map(CATS.map((c) => [c.id, c]));

export const CAT_IDS = CATS.map((c) => c.id);
