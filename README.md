# 📉 股价提醒 Stock Alert

美股股价实时监控工具，接入 Finnhub API，跌破目标价时浏览器弹窗提醒。

## 功能

- 🔍 股票代码模糊搜索（输入自动匹配公司名）
- 📊 实时价格轮询（可选 10s / 15s / 30s / 60s）
- 🔔 跌破目标价时浏览器弹窗通知
- 📈 显示当前价、日涨跌幅、距提醒价百分比
- 🌙 暗色主题，移动端适配

## 部署到 Vercel（3 步）

### 第 1 步：获取 Finnhub API Key

1. 打开 [finnhub.io/register](https://finnhub.io/register)
2. 免费注册，获取 API Key
3. API Key 在使用时输入（前端保存，无需配置环境变量）

### 第 2 步：上传到 GitHub

```bash
# 创建新的 GitHub 仓库后：
cd stock-alert
git init
git add .
git commit -m "初始提交：股价提醒工具"
git branch -M main
git remote add origin https://github.com/你的用户名/stock-alert.git
git push -u origin main
```

### 第 3 步：部署到 Vercel

1. 打开 [vercel.com](https://vercel.com)，用 GitHub 登录
2. 点击 **"Add New Project"**
3. 选择刚才推送的 `stock-alert` 仓库
4. Framework 选择 **Vite**（通常会自动识别）
5. 点击 **Deploy**
6. 等待约 30 秒，部署完成后会得到一个 `https://stock-alert-xxx.vercel.app` 的网址

完成！打开网址，输入 Finnhub API Key 即可使用。

## 本地开发

```bash
npm install
npm run dev
```

打开 http://localhost:5173

## 技术栈

- React 18 + Vite
- Finnhub REST API
- 浏览器 Notification API
- 纯 CSS（无框架依赖）

## 注意事项

- Finnhub 免费版限制 60 次 API 调用/分钟
- 非美股交易时间显示最新收盘价
- API Key 仅保存在浏览器内存中，刷新后需重新输入
- 需保持页面打开才能持续监控
