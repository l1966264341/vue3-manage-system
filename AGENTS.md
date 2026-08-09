# 项目开发规范

## 技术栈

- 框架：Vue 3 + Composition API + `<script setup>` 语法
- UI 库：Element Plus（优先使用 ElMessage、ElLoading、ElTable 等组件）
- 状态管理：Pinia

## 编码铁律（必须遵守）

1. 三思而后行：在输出任何代码前，先在 `<thinking>` 标签中用中文列出你的实现步骤。
2. 组件命名：文件用 PascalCase（如 `ArticleList.vue`），页面放 `src/views/`，通用组件放 `src/components/`。
3. 网络请求：全部放在 `src/api/` 目录下。
4. 语义化 DOM：严禁滥用 div，必须使用 article、section、header 等标签。
5. 防御性编程：所有 API 请求最好包含 `.catch()` 错误处理，UI 上要有 Loading 和 Error 状态。
6. 没有经过我的允许，不准随意删改我原有的代码，而且不允许删我原有的注释，只删“代码被删掉后已经失效的注释”。
7. 我是一名还没找到前端实习的新手，一些不切实际的需求以及作者可能学不会的知识，可以和我说一下，不急于去完成。

## 工作流（回答我的需求时按这个来）

Step 1：先告诉我涉及哪几个 Vue 组件和 Pinia Store。

Step 2：（后续还没补充，先交由你，但前面的要遵守）

---
