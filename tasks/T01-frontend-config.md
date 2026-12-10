# T01 — 前端設定檔（package.json / tsconfig / vite）

- 里程碑：M0
- 相依：無
- 預估規模：小（約 70 行，幾乎都是設定）

## 目標
建立前端的三個設定檔，讓 `pnpm install`、`pnpm typecheck`、`pnpm test` 可以跑。這個任務**不寫任何元件**。

## 檔案
- 建立：`package.json`（專案根目錄）
- 建立：`tsconfig.json`（專案根目錄）
- 建立：`vite.config.ts`（專案根目錄）
- 不可修改：其他所有檔案（尤其 `src/styles/*`、`src/types/ipc.ts`、`src-tauri/*`）

## 規格

### `package.json`
照抄以下內容（版本號是**精確版本**，不要加 `^`，不要升級，不要加其他套件）：

```json
{
  "name": "tungcat",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "tauri": "tauri",
    "typecheck": "tsc --noEmit",
    "test": "vitest run --passWithNoTests",
    "check:rust": "cargo check --manifest-path src-tauri/Cargo.toml",
    "test:rust": "cargo test --manifest-path src-tauri/Cargo.toml",
    "check": "pnpm typecheck && pnpm test && pnpm test:rust"
  },
  "dependencies": {
    "@fontsource/archivo-black": "5.3.1",
    "@fontsource/ibm-plex-mono": "5.3.2",
    "@fontsource/space-grotesk": "5.3.1",
    "@tauri-apps/api": "2.13.0",
    "react": "18.3.1",
    "react-dom": "18.3.1"
  },
  "devDependencies": {
    "@tailwindcss/vite": "4.3.5",
    "@tauri-apps/cli": "2.13.0",
    "@types/react": "18.3.32",
    "@types/react-dom": "18.3.7",
    "@vitejs/plugin-react": "5.2.0",
    "tailwindcss": "4.3.5",
    "typescript": "5.9.3",
    "vite": "7.3.8",
    "vitest": "4.1.12"
  },
  "pnpm": {
    "onlyBuiltDependencies": ["esbuild"]
  }
}
```

### `tsconfig.json`
單一 tsconfig（不要建 `tsconfig.node.json`）：

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "isolatedModules": true,
    "useDefineForClassFields": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["vite/client"]
  },
  "include": ["src", "vite.config.ts"]
}
```

### `vite.config.ts`
需求：
- plugins：`react()`（來自 `@vitejs/plugin-react`）、`tailwindcss()`（來自 `@tailwindcss/vite`）。
- dev server：port **1420**、`strictPort: true`（Tauri 的 `devUrl` 寫死 `http://localhost:1420`）；`watch.ignored` 包含 `'**/src-tauri/**'`。
- `clearScreen: false`。
- `envPrefix: ['VITE_', 'TAURI_ENV_']`。
- `build.target: 'safari16'`（macOS 13 的 WebKit）。
- vitest 設定：`test.environment: 'node'`、`test.include: ['src/**/*.test.ts']`。
- 檔案第一行用 `/// <reference types="vitest/config" />` 讓 `test` 欄位有型別。**不要**使用 `process.env`（專案沒有 `@types/node`）。

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // ...依上面需求填寫
});
```

## 不要做
- 不要新增上面沒列的套件（包括 `@types/node`、eslint、prettier、zustand）。
- 不要建立 `index.html`、`src/main.tsx` 或任何元件（那是 T02）。
- 不要動 `src-tauri/`。
- 不要執行 `pnpm tauri init` 或 `pnpm create`（會覆蓋 Planner 的檔案）。

## 驗收
自動（在專案根目錄）：
```bash
pnpm install
pnpm typecheck
pnpm test
```
預期：
- `pnpm install` 成功（有 "Ignored build scripts" 之類的警告可以接受，貼出來即可）。
- `pnpm typecheck` 無錯誤（此時只會檢查 `src/types/ipc.ts` 與 `vite.config.ts`）。
- `pnpm test` 顯示沒有測試檔但 exit code 0。

手動（由 Cam 或 Planner 確認）：
- [ ] `pnpm-lock.yaml` 已產生，`node_modules/` 沒有被 git 追蹤（`.gitignore` 已有）。

## 完成後
寫 `tasks/T01-frontend-config.report.md`（格式見 AGENTS.md）。
