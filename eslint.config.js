// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const fromDesign = 'Every look comes from src/design/tokens.json. Use';

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    // The library page looks like a website, not like the app. The rest are drawings and unused starter files.
    ignores: [
      'src/design/**', 'src/features/component-library/**', 'src/components/{star-foil,avatar,animated-icon,animated-icon.web,themed-text,themed-view,hint-row,web-badge}.tsx',
      'src/components/ui/**', 'src/constants/**', 'src/features/collector/card-foil.tsx',
    ],
    rules: {
      'no-restricted-syntax': ['error',
        {selector: 'Literal[value=/#[0-9a-fA-F]{6}/]', message: `${fromDesign} colors, hues or shadows from '@/design'.`},
        {selector: 'Property[key.name=/^(fontSize|lineHeight)$/][value.type="Literal"]', message: `${fromDesign} type or ds.font from '@/design'.`},
        {selector: 'Property[key.name="fontFamily"][value.type="Literal"]', message: `${fromDesign} type, ds.font or ds.family from '@/design'.`},
        {selector: 'Property[key.name=/^border.*Radius$/] > Literal[value>0]', message: `${fromDesign} ds.radius from '@/design'.`},
        {selector: 'Property[key.name=/^(gap|rowGap|columnGap|padding|paddingHorizontal|paddingVertical|margin|marginHorizontal|marginVertical)$/] > Literal[value>0]', message: `${fromDesign} ds.space from '@/design'.`},
      ],
    },
  },
]);
