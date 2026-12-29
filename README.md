# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Prototype interactions

- The same dock follows card details into set, Pokémon, and illustrator pages. Its card actions morph into the selected navigation destination as the page slides in, then morph back as it slides out.
- Add a copy opens a panel with the variant, condition, quantity, price paid and the date bought, today by default. Once a card is owned, Owned opens Your copies, where each group shows its quantity, opens for editing by its pencil or is swiped left to remove with Undo. Editing changes the quantity, the variant, the condition and the price paid, for all copies or for each one, and the plus next to it adds another copy.

## Prototype backlog

- **Add to collection popup** — Revisit a visual finish picker with side-by-side Normal, Holofoil, and Reverse Holofoil previews and a clear confirmation step.
- **Owned copies** — Explore a layered stack of offset card previews grouped by finish, with a copy count and access to copy management.
- **Pill above the collection value** — On Home, show progress in the set closest to completion, such as "Perfect Order · 64 / 88", and open that set on tap. Fall back to the card count when every set is below about 10%, and hide it for an empty collection. Keep it neutral grey. Other ideas: cards added this week (needs an added date), cards left to finish a set, next set release. Reference: `../design-assets/home/reference-pill-above-price.png`.

## Design library

All colors, text styles, spacing, radii, shadows and durations live in `src/design/tokens.json`. The app reads them from `@/design`, and lint refuses values written by hand (`src/design` and a few drawings are the exceptions).

- Browse and edit: run the app and open `http://localhost:8081/components` on the computer. A changed value is written to `tokens.json` and the phone reloads with it. The page can save only in development.
- Use `type.row` for a finished text style, `ds.font.row` when the text has its own color, `ds.space.lg`, `ds.radius.group`, `colors.ink`, and `toneFor` / `glowFor` / `tintFor` for gains and losses.
- `colors.brand` belongs to collecting: progress and active filters. It is black, the user turned blue down.
- A new shared component gets an entry in `src/features/component-library/examples.tsx`.
