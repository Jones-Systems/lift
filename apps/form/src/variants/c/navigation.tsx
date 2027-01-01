import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable, Platform, Modal, type LayoutRectangle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { Box, Txt, Button, type ControlState } from './primitives';
import { t, s, useMargin, focusStyle, shadow, easingOut } from './theme';
import { Icon, StatusGlyphs } from './assets/icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useFrame, focusMarginElement } from './capture';
import { craft } from './crafttokens';
import type { ScreenId } from '../../types';
export const screens:ScreenId[]=['today','plan','workout','coach','progress'];
// A frame narrower than any island phone (a 320 pt preview) draws the status bar the way those phones do, with no
// island: the island is kept only while the measured icons still clear it.
export function WebStatus() {
 const [width,setWidth]=useState(0);
 const [icons,setIcons]=useState(0);
 const island=width===0||icons===0||(width-t.render.islandWidth)/2>=t.render.statusInset+icons+t.render.statusIconGap;
 return Platform.OS==='web'?<View accessible={false} importantForAccessibility="no-hide-descendants" onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{height:t.render.safeTop,flexShrink:0}}>
   <Txt role="labelMd" chrome style={{position:'absolute',left:t.render.statusInset,top:t.render.statusTop}}>9:41</Txt>
   {island&&<View testID="c-status-island" style={{position:'absolute',top:t.render.islandTop,alignSelf:'center',width:t.render.islandWidth,height:t.render.islandHeight,borderRadius:t.render.islandRadius,backgroundColor:t.role.text.primary}}/>}
   <View onLayout={e=>setIcons(e.nativeEvent.layout.width)} style={{position:'absolute',right:t.render.statusInset,top:t.render.statusTop,flexDirection:'row',gap:t.render.statusIconGap,alignItems:'center'}}><StatusGlyphs/></View>
 </View>:null;
}
export function HomeArea() {
 const insets=useSafeAreaInsets();
 return <View accessible={false} importantForAccessibility="no" style={{height:Platform.OS==='web'?t.render.safeBottom:insets.bottom,backgroundColor:t.role.surface.bar,flexShrink:0}}>{Platform.OS==='web'&&<View style={{position:'absolute',bottom:t.render.homeBottom,alignSelf:'center',width:t.render.homeWidth,height:t.render.homeHeight,borderRadius:t.radius.xs,backgroundColor:t.role.text.primary}}/>}</View>;
}
// C-23. The bar's top ruling and the active indicator are overlays drawn above the items, in that order: the items sit
// at the bar's true top (icon at y 8, not 8 plus the border), a pressed wash never hides the ruling, and the 3 pt
// indicator inks over the hairline at y 0 instead of floating a point beneath it. Switching tabs does not animate.
export function Tabs({screen,onChange,prefix='c-tab-',visualState='default'}:{screen:ScreenId;onChange?:(s:ScreenId)=>void;prefix?:string;visualState?:ControlState}) {
 const overlay={position:'absolute',top:t.space.none,left:t.space.none,right:t.space.none} as const;
 return <View accessibilityRole="tablist" style={{height:t.layout.tabBarHeight,flexDirection:'row',backgroundColor:t.role.surface.bar,flexShrink:0}}>
   {screens.map(id=><Tab key={id} screen={id} selected={id===screen} onPress={()=>onChange?.(id)} testID={prefix+id} visualState={visualState}/>)}
   <View testID={prefix+'rule'} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[overlay,{height:t.border.hairline,backgroundColor:t.role.line.ruling}]}/>
   <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[overlay,{flexDirection:'row'}]}>{screens.map(id=><View key={id} style={{flex:1,alignItems:'center'}}>{id===screen&&<View testID={`${prefix}${id}-indicator`} style={{width:t.size.tabIndicatorWidth,height:t.size.tabIndicatorHeight,backgroundColor:t.role.line.selected}}/>}</View>)}</View>
 </View>;
}
function Tab({screen,selected,onPress,testID,visualState}:{screen:ScreenId;selected:boolean;onPress:()=>void;testID:string;visualState:ControlState}) {
 const frame=useFrame<View>(testID);const [focused,setFocused]=useState(false);
 const label=screen[0].toUpperCase()+screen.slice(1);
 return <Pressable {...frame} testID={testID} accessibilityRole="tab" accessibilityState={{selected}} accessibilityLabel={label} onPress={onPress} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={({pressed})=>[{flex:1,alignItems:'center',paddingTop:t.render.tabIconTop,gap:t.space.xxs,minWidth:t.space.none,backgroundColor:pressed||visualState==='pressed'?t.role.surface.pressed:undefined,borderRadius:t.radius.xs},(focused||visualState==='focus')&&focusStyle]}>
   <Icon name={screen} color={selected?t.role.icon.selected:t.role.icon.muted}/><Txt role="labelSm" tab tone={selected?'accent':'secondary'} numberOfLines={1}>{label}</Txt>
 </Pressable>;
}
// At large text sizes (stacked margin) Close moves above the title so the title keeps the full measure. Its
// reported rectangle stays relative to the title row, which is still the first child at the sheet's padding origin.
export function ConfirmationBody({count,onKeep,onConfirm,prefix='c-workout-reset-',includeInset=true,onControlLayout}: {count:number;onKeep?:()=>void;onConfirm?:()=>void;prefix?:string;includeInset?:boolean;onControlLayout?:(index:number,rect:LayoutRectangle)=>void}) {
 const insets=useSafeAreaInsets();const {stacked}=useMargin();
 return <Box testID={prefix+'sheet'} accessibilityViewIsModal onAccessibilityEscape={onKeep} style={{backgroundColor:t.role.surface.raised,borderTopLeftRadius:t.radius.lg,borderTopRightRadius:t.radius.lg,borderCurve:'continuous',paddingHorizontal:t.space.lg,paddingTop:t.space.xl,paddingBottom:t.space.xl+(includeInset?(Platform.OS==='web'?t.render.safeBottom:insets.bottom):t.space.none),boxShadow:shadow('sheet')}}>
   <View testID={prefix+'title-row'} style={stacked?{flexDirection:'column-reverse',alignItems:'stretch'}:{flexDirection:'row',alignItems:'flex-start'}}><Txt role="titleLg" accessibilityRole="header" accessible testID={prefix+'title'} style={stacked?undefined:s.flex}>Start this workout over?</Txt><View style={stacked?{alignSelf:'flex-end'}:undefined} onLayout={e=>onControlLayout?.(0,{...e.nativeEvent.layout,y:e.nativeEvent.layout.y+t.space.xl,x:e.nativeEvent.layout.x+t.space.lg})}><Button kind="text" label="Close" onPress={onKeep} testID={prefix+'close'}/></View></View>
   <Txt tone="secondary" style={s.smallGap}>This clears {count} confirmed sets from today. Earlier days are not affected.</Txt>
   <View style={s.footerGap} onLayout={e=>onControlLayout?.(1,e.nativeEvent.layout)}><Button label="Keep my sets" onPress={onKeep} testID={prefix+'keep'}/></View>
   <View style={s.gap} onLayout={e=>onControlLayout?.(2,e.nativeEvent.layout)}><Button label="Start over" kind="secondary" caution onPress={onConfirm} testID={prefix+'confirm'}/></View>
 </Box>;
}
/**
 * C-24 reset confirmation. Position is sprung and opacity is timed: the sheet rises sheetFrom → 0 on a critically
 * damped spring that also carries a drag's release velocity into the settle or the dismiss, while sheet and scrim
 * fade on timing curves so the backdrop stays crisp and never overshoots. The drag offset is tracked apart from the
 * present / dismiss lift, so the scrim follows only the finger (contract §4). Reduce Motion keeps every threshold,
 * holds sheet and scrim still while tracking, settles instantly and fades in or out over motion.duration.reducedFade.
 */
export function ResetSheet({visible,count,onKeep,onConfirm}:{visible:boolean;count:number;onKeep:()=>void;onConfirm:()=>void}) {
 const {reducedMotion}=useMargin();
 const presence=useSharedValue(0),backdrop=useSharedValue(0),lift=useSharedValue(0),drag=useSharedValue(0),height=useSharedValue(1),startX=useSharedValue(0),startY=useSharedValue(0),closing=useSharedValue(false),controls=useSharedValue<LayoutRectangle[]>([]);
 const [mounted,setMounted]=useState(visible);
 const shown=useRef(false),motion=useRef(reducedMotion);motion.current=reducedMotion;
 const fade=reducedMotion?t.motion.duration.reducedFade:t.motion.duration.sheet;
 const dismiss=(complete:()=>void,velocity:number=t.space.none)=>{
  'worklet';
  if(closing.value)return;closing.value=true;
  if(!reducedMotion)lift.value=withSpring(t.motion.distance.sheetFrom,{...craft.spring.sheet,velocity});
  backdrop.value=withTiming(0,{duration:reducedMotion?fade:craft.sheet.backdropOut,easing:easingOut});
  presence.value=withTiming(0,{duration:fade,easing:easingOut},finished=>{if(finished)scheduleOnRN(complete);});
 };
 const settle=(velocity:number=t.space.none)=>{
  'worklet';
  drag.value=reducedMotion?t.space.none:withSpring(t.space.none,{...craft.spring.sheet,velocity});
 };
 const keep=()=>dismiss(onKeep);
 useEffect(()=>{
  if(visible){
   setMounted(true);closing.value=false;drag.value=0;presence.value=0;backdrop.value=0;
   const still=motion.current;
   lift.value=still?t.space.none:t.motion.distance.sheetFrom;
   if(!still)lift.value=withSpring(t.space.none,craft.spring.sheet);
   presence.value=withTiming(1,{duration:still?t.motion.duration.reducedFade:t.motion.duration.sheet,easing:easingOut});
   backdrop.value=withTiming(1,{duration:still?t.motion.duration.reducedFade:craft.sheet.backdropIn,easing:easingOut});
   requestAnimationFrame(()=>focusMarginElement('c-workout-reset-title'));
  }else{
   setMounted(false);
   // Focus returns to the opener only when the sheet actually closes, never on first mount. After Start over the
   // opener is gone, so focus lands on the page title instead.
   if(shown.current)requestAnimationFrame(()=>{if(!focusMarginElement('c-workout-reset'))focusMarginElement('c-workout-title');});
  }
  shown.current=visible;
 },[visible,presence,backdrop,lift,drag,closing]);
 const limits=t.gesture.sheetDismiss;
 const pan=Gesture.Pan().withTestId('c-workout-reset-pan').maxPointers(limits.maxPointers).manualActivation(true)
  .onTouchesDown((event,manager)=>{
    if(event.numberOfTouches!==limits.maxPointers||closing.value){manager.fail();return;}
    const touch=event.allTouches[0];if(!touch)return;
    if(controls.value.some(r=>touch.x>=r.x&&touch.x<=r.x+r.width&&touch.y>=r.y&&touch.y<=r.y+r.height)){manager.fail();return;}
    startX.value=touch.absoluteX;startY.value=touch.absoluteY;
  })
  .onTouchesMove((event,manager)=>{
    if(event.numberOfTouches!==limits.maxPointers){manager.fail();return;}
    const touch=event.allTouches[0];if(!touch)return;
    const dx=touch.absoluteX-startX.value,dy=touch.absoluteY-startY.value;
    if(dy>=limits.activationTravel&&dy>=Math.abs(dx)*limits.verticalDominance)manager.activate();
    else if(dy<=-limits.activationTravel||Math.abs(dx)>=limits.activationTravel&&Math.abs(dx)*limits.verticalDominance>Math.abs(dy))manager.fail();
  })
  .onUpdate(event=>{if(!closing.value)drag.value=Math.max(0,Math.min(height.value,event.translationY));})
  .onEnd((event,success)=>{
    if(closing.value)return;
    const travel=Math.max(0,Math.min(height.value,event.translationY));
    if(success&&(travel>=limits.dismissTravel||travel>=limits.flingMinTravel&&event.velocityY>=limits.dismissVelocity))dismiss(onKeep,event.velocityY);
    else settle(success?event.velocityY:t.space.none);
  })
  .onFinalize((_event,success)=>{if(!success&&!closing.value)settle();});
 const sheet=useAnimatedStyle(()=>({opacity:presence.value,transform:[{translateY:reducedMotion?t.space.none:lift.value+drag.value}]}));
 const scrim=useAnimatedStyle(()=>({opacity:backdrop.value*(reducedMotion?1:1-Math.min(1,drag.value/height.value))}));
 if(!mounted)return null;
 const content=<View style={{flex:1,justifyContent:'flex-end'}} onAccessibilityEscape={keep}>
   <Animated.View testID="c-workout-reset-scrim" style={[{position:'absolute',top:t.space.none,bottom:t.space.none,left:t.space.none,right:t.space.none,backgroundColor:t.role.overlay.scrim},scrim]}><Pressable accessibilityRole="button" accessibilityLabel="Keep my sets" onPress={keep} style={{flex:1}}/></Animated.View>
   <GestureDetector gesture={pan}><Animated.View testID="c-workout-reset-surface" onLayout={e=>{height.value=e.nativeEvent.layout.height;}} style={sheet}><ConfirmationBody count={count} onKeep={keep} onConfirm={()=>dismiss(onConfirm)} onControlLayout={(index,rect)=>{const next=[...controls.value];next[index]=rect;controls.value=next;}}/></Animated.View></GestureDetector>
 </View>;
 return Platform.OS==='web'?<View style={{position:'absolute',top:t.space.none,bottom:t.space.none,left:t.space.none,right:t.space.none}}>{content}</View>:<Modal visible transparent animationType="none" onRequestClose={keep} onShow={()=>focusMarginElement('c-workout-reset-title')} statusBarTranslucent>{content}</Modal>;
}
