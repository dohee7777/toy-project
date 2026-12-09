// SVG 파일을 React 컴포넌트로 불러오기 위한 설정 (react-native-svg-transformer)
// 사용 예: import HomeIcon from "@/assets/icons/home.svg"; <HomeIcon width={24} height={24} color={c.icon.default} />
const { getDefaultConfig } = require("expo/metro-config");

module.exports = (() => {
  const config = getDefaultConfig(__dirname);

  const { transformer, resolver } = config;

  config.transformer = {
    ...transformer,
    babelTransformerPath: require.resolve("react-native-svg-transformer/expo"),
  };
  config.resolver = {
    ...resolver,
    assetExts: resolver.assetExts.filter((ext) => ext !== "svg"),
    sourceExts: [...resolver.sourceExts, "svg"],
  };

  return config;
})();
