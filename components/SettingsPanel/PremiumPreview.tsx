import React from 'react';
import type { PremiumStyle, MessageRenderConfig } from '../../types';
import ScribbleBox from '../ScribbleBox';
import { PanelCard } from './PanelPrimitives';
import { resolveMaterialColors } from '../../utils/printMaterials';
import { getThemeColors } from '../../utils/colors';

interface Props {
  premiumStyle: PremiumStyle;
  renderConfig: MessageRenderConfig;
}

export const PremiumPreview: React.FC<Props> = ({ premiumStyle, renderConfig }) => {
  const base = getThemeColors(renderConfig.themeColor);
  const colors = resolveMaterialColors(base, renderConfig.printMaterial, renderConfig.printMaterialPalette, renderConfig.userColorMessageBoxes);
  const hasMaterial = renderConfig.printMaterial !== undefined && renderConfig.printMaterial !== "sketch";
  return (
    <PanelCard className="p-4">
      <div className="sketch-help-text text-sm mb-2">Live Preview</div>
      <ScribbleBox
        roughness={renderConfig.roughness}
        bowing={renderConfig.bowing}
        fillStyle={renderConfig.fillStyle}
        hachureAngle={renderConfig.hachureAngle}
        hachureGap={renderConfig.hachureGap}
        strokeWidth={renderConfig.strokeWidth}
        fillWeight={renderConfig.fillWeight}
        fillShapeRoughnessGain={renderConfig.fillShapeRoughnessGain}
        disableMultiStroke={renderConfig.disableMultiStroke}
        disableMultiStrokeFill={renderConfig.disableMultiStrokeFill}
        preserveVertices={renderConfig.preserveVertices}
        strokeLineDash={renderConfig.strokeLineDash}
        strokeLineDashOffset={renderConfig.strokeLineDashOffset}
        backgroundColor={hasMaterial ? colors.backgroundColor : renderConfig.themeColor}
        strokeColor={hasMaterial ? colors.strokeColor : renderConfig.themeColor}
        animated={true}
        seed={42}
        boilIntensity={renderConfig.boilIntensity}
        animationSpeed={renderConfig.animationSpeed}
        variationIntensity={renderConfig.variationIntensity}
        showShadow={renderConfig.shadowEnabled}
        shadowIntensity={renderConfig.shadowIntensity}
        showTail={renderConfig.messageTailEnabled}
        tailPosition="left"
        messageShape={renderConfig.messageShape}
        printMaterial={renderConfig.printMaterial}
        padding={8}
        maxWidth={400}
        minWidth={200}
        doodles={false}
        doodleStyle="none"
        doodleDensity={3}
        curveStepCount={renderConfig.curveStepCount}
        curveFitting={renderConfig.curveFitting}
        fillLineDash={renderConfig.fillLineDash}
        fillLineDashOffset={renderConfig.fillLineDashOffset}
        simplification={renderConfig.simplification}
        dashOffset={renderConfig.dashOffset}
        dashGap={renderConfig.dashGap}
        zigzagOffset={renderConfig.zigzagOffset}
        premium={premiumStyle}
      >
        <div className="px-4 py-2 text-sm" style={hasMaterial ? { color: colors.textColor } : undefined}>
          <span className="font-bold">PremiumUser</span>: This is a test message!
        </div>
      </ScribbleBox>
    </PanelCard>
  );
};
