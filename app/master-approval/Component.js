sap.ui.define(["sap/fe/core/AppComponent"], function (AppComponent) {
  "use strict";
  // Fiori Elements 앱의 시작점: 실제 화면은 manifest.json + 어노테이션(.cds)을 보고 자동으로 그려집니다.
  return AppComponent.extend("onboarding.masterapproval.Component", {
    metadata: { manifest: "json" }
  });
});