// Shared schema for runtime documents and the browser editor.
export const scientificBlocks = Object.freeze({
  text: Object.freeze({ component: 'SampleText', editor: 'textarea', menuLabel: 'Texto', fieldLabel: 'Texto da nota' }),
  heading: Object.freeze({ component: 'SampleHeading1', editor: 'input', menuLabel: 'H1', fieldLabel: 'H1', level: 1 }),
  subheading: Object.freeze({ component: 'SampleHeading2', editor: 'input', menuLabel: 'H2', fieldLabel: 'H2', level: 2 }),
  minorHeading: Object.freeze({ component: 'SampleHeading3', editor: 'input', menuLabel: 'H3', fieldLabel: 'H3', level: 3 }),
  code: Object.freeze({ component: 'SampleCode', editor: 'textarea', menuLabel: 'Código', fieldLabel: 'Código' }),
  portion: Object.freeze({ component: 'SamplePortion', editor: 'input', menuLabel: 'Dividir amostra', fieldLabel: 'Nome da porção' }),
  furnaceRamp: Object.freeze({ component: 'SampleFurnaceRamp', editor: 'ramp', menuLabel: 'Rampa de forno', fieldLabel: 'Rampa de forno', level: undefined }),
  calculation: Object.freeze({ component: 'SampleCalculator', editor: 'calculation', menuLabel: 'Adicionar calculadora', fieldLabel: 'Adicionar calculadora' }),
  attachment: Object.freeze({ component: 'SampleAttachment', editor: 'attachment', menuLabel: 'Importar dados', import: 'attachment' }),
  image: Object.freeze({ component: 'SampleImage', editor: 'image', menuLabel: 'Importar imagem', fieldLabel: 'Imagem da nota', import: 'image' }),
  characterization: Object.freeze({ component: 'SampleData', editor: 'textarea', fieldLabel: 'Importar dados' }),
  opaqueMdx: Object.freeze({ editor: 'source' }),
});
