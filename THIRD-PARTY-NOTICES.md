# 第三方声明（SH-Writer-EN）

本仓库的作品代码与文档按 MIT License 授权，见 `LICENSE`。

## 1. 英语朗读音频

- 文件：`assets/audio/` 下 1298 个 mp3（`w_*.mp3` 1250 个、`p01.mp3`–`p48.mp3` 48 个），构建时内联进 `dist/sh-writer-en.html`。
- 合成方式：本机 **Piper TTS**（<https://github.com/OHF-Voice/piper1-gpl>，GPL-3.0，仅作为工具使用、未随仓库分发）配合 **en_US-ljspeech-high** 语音模型。
- 模型来源：<https://huggingface.co/rhasspy/piper-voices>；`MODEL_CARD-en_US-ljspeech-high.md` 注明 Dataset 为 **LJSpeech**（公有领域，LibriVox 志愿者录音，公共领域捐赠），Trained from scratch。
- **仓库与构建产物中不包含任何第三方录音、LJSpeech 原始音频、语音模型权重或 Piper 二进制文件**；只包含本地合成生成的 MP3。
- 48 条音标声母/韵母由同一模型用 IPA 音素（`[[...]]`）合成，其中 `p01..p48` 使用较慢语速并加了头尾静音以便听辨。

## 2. 未包含的历史内容

早期开发曾试验 gTTS、edge-tts 与其他来源的音标/词音；这些音频和生成脚本**没有**进入本公开仓库，也未进入 `dist/sh-writer-en.html` 或 `assets/audio/`。本仓库的音频目录只含上述本地合成的新音频。
