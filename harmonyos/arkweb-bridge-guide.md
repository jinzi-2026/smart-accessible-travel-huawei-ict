# 鸿蒙 HarmonyOS 元服务 & ArkWeb 集成指引

本工程在保持标准 Web/PWA 全平台零门槛访问的同时，内置了面向 **HarmonyOS ArkWeb 容器与元服务万能卡片** 的渐进增强桥接层 [src/app/harmonyBridge.ts](../src/app/harmonyBridge.ts)。

## 1. ArkWeb JSBridge 注册示例（ArkTS 侧）
在 DevEco Studio 创建 HarmonyOS 元服务工程，通过 `Web` 组件加载华为云 ECS 公网部署地址，并通过 `javaScriptProxy` 注入 `harmonyAccessibleBridge`：

```ts
Web({ src: 'https://your-huawei-ecs-domain/?theme=mech', controller: this.webController })
  .javaScriptAccess(true)
  .domStorageAccess(true)
  .javaScriptProxy({
    object: {
      vibrateTick: (intensity: string) => {
        // 对应黑金 3D 机械星盘刻度旋停时的细腻触感反馈
        vibrator.startVibration({ type: 'time', duration: intensity === 'medium' ? 14 : 7 }, { usage: 'touch' })
      },
      speak: (text: string, rate: number) => {
        // 桥接鸿蒙系统原生 TTS / 屏幕朗读引擎
        return nativeAccessibleTts.speak(text, rate)
      },
      syncMetaCard: (payloadJson: string) => {
        // 将 CareEscortAgent 生成的大字求助卡同步至桌面 2x2 万能卡片
        formProvider.updateForm(this.sosFormId, formBindingData.createFormBindingData(JSON.parse(payloadJson)))
      }
    },
    name: 'harmonyAccessibleBridge',
    methodList: ['vibrateTick', 'speak', 'syncMetaCard'],
    controller: this.webController
  })
```

## 2. 元服务万能卡片配置
见同目录下 [meta-service-card.json](meta-service-card.json)，定义了：
- **2×2 大字求助沟通卡**（一键直达 `#help` 全屏大字亮屏，离线可用）
- **2×4 无障碍出行 A–E 协同卡片**（同步 5-Agent 守门状态与出行预约提醒，直达 `#agent-studio`）
