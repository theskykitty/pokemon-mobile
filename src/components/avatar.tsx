import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';

export function Avatar({size = 40}: {size?: number}) {
  return (
    <LinearGradient colors={['#F4F5F4', '#D3D7D4']}
      style={{width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center'}}>
      <Svg width={size * 0.6} height={size * 0.6} viewBox="0 0 24 24">
        <Path d="M7.5 9V10.2M16.5 9V10.2M8.5 14.5C10.3 16.6 13.7 16.6 15.5 14.5" fill="none" stroke="#232624"
          strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </LinearGradient>
  );
}
