import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Platform, type TextProps, type ViewProps, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon, type IconName } from './assets/icons';
import { useFrame } from './capture';
import { t, textStyle, contentStyle, focusStyle, useMargin, easingOut, easingStandard, figureRuns, hasPunctuation, proportionalRun, splitsFigures, s, type TypeRole, type TextTone } from './theme';
import { craft } from './crafttokens';

/** The words of a text node when its children are only strings and numbers; null for anything richer. */
function plainLine(children: React.ReactNode): string | null {
  if (typeof children === 'string') return children;
  if (typeof children === 'number') return String(children);
  if (!Array.isArray(children)) return null;
  let line = '';
  for (const child of children) {
    if (typeof child === 'string' || typeof child === 'number') line += child;
    else if (child !== null && child !== undefined && typeof child !== 'boolean') return null;
  }
  return line;
}
// Editorial line breaking: iOS's standard strategy (the one UILabel uses) avoids one-word last lines in headings,
// leads and notes. Chrome text (status bar, tab labels) never wraps, so it keeps the plain strategy.
// Meta and label lines keep their figures tabular and set everything else proportional (see `figureRuns`), so a
// sentence never opens a gap before its period or comma.
export function Txt({ role='bodyMd', tone='primary', style, testID, tab=false, chrome=false, onLayout, children, ...props }: Omit<TextProps,'role'> & {role?:TypeRole; tone?:TextTone; tab?:boolean; chrome?:boolean}) {
  const env = useMargin();
  const frame = useFrame<Text>(testID);
  const display = role.startsWith('display') || role === 'figureLg';
  const line = splitsFigures(role) ? plainLine(children) : null;
  const runs = line === null ? null : figureRuns(line);
  const figures = !runs || runs.some(run => run.figure);
  const split = !!runs && figures && runs.some(run => !run.figure && hasPunctuation(run.text));
  return <Text lineBreakStrategyIOS={chrome || tab ? 'none' : 'standard'} {...props} {...frame} onLayout={event=>{frame.onLayout();onLayout?.(event);}} testID={testID} allowFontScaling={!chrome} maxFontSizeMultiplier={tab ? t.a11y.maxScaleTab : display ? t.a11y.maxScaleDisplay : t.a11y.maxScaleBody} style={[textStyle(role, env.webLarge && !tab && !chrome, figures),{color:t.role.text[tone]},style]}>
    {split ? runs.map((run,i)=>run.figure ? run.text : <Text key={i} style={proportionalRun}>{run.text}</Text>) : children}
  </Text>;
}
/** A View that registers for capture by testID and can also hand its host node to a caller (a scroll target). */
export function Box({ testID, onLayout, nodeRef, ...props }: ViewProps & {nodeRef?:(node:View|null)=>void}) {
  const frame = useFrame<View>(testID);
  const captureRef = frame.ref;
  const ref = useCallback((node:View|null)=>{captureRef(node);nodeRef?.(node);},[captureRef,nodeRef]);
  return <View {...props} ref={ref} onLayout={event=>{frame.onLayout();onLayout?.(event);}} testID={testID} />;
}
export function Content({style,...props}:ViewProps) { const {stacked}=useMargin(); return <Box {...props} style={[contentStyle(stacked),style]} />; }
export function Section({heading,children,testID,style,stacked:forceStacked}:React.PropsWithChildren<{heading?:string;testID?:string;style?:StyleProp<ViewStyle>;stacked?:boolean}>) {
  const env=useMargin(); const stacked=forceStacked ?? env.stacked;
  return <Box testID={testID} style={[{marginBottom:t.layout.sectionGap},style]}>
    <View pointerEvents="none" accessible={false} importantForAccessibility="no" style={{position:'absolute',top:t.space.none,bottom:t.space.none,left:stacked?t.layout.stackedMarginRuleLeft:t.layout.ruleLeft,width:t.layout.ruleWidth,backgroundColor:t.role.line.margin}} />
    {heading && <View style={[contentStyle(stacked),{marginBottom:t.layout.sectionHeadingToBody}]}><Txt role="titleLg" accessibilityRole="header">{heading}</Txt></View>}
    {children}
  </Box>;
}
// A calendar date is reading text, not a changing figure: tabular figures in this face also set the comma on a figure
// width ("Wednesday , October 7"), so the date line is proportional. A coach or workout context line stays tabular.
const proportionalDate: TextStyle = { fontVariant: ['proportional-nums'] };
export function Header({screen,date,title,lead}: {screen:string;date:string;title:string;lead?:string}) {
  const context = ['coach','workout'].includes(screen);
  return <Box style={{paddingTop:t.layout.pageHeaderTop,paddingHorizontal:t.layout.screenInsetX,paddingBottom:t.layout.headerBottom}}>
    <Txt role="metaMd" tone="secondary" testID={`c-${screen}-${context?'context':'date'}`} style={context?undefined:proportionalDate}>{date}</Txt>
    <Txt role="displayXl" accessibilityRole="header" testID={`c-${screen}-title`} style={{marginTop:t.layout.dateToTitle}}>{title}</Txt>
    {!!lead && <Txt role="bodyLead" tone="secondary" testID={`c-${screen}-lead`} style={{marginTop:t.layout.titleToLead}}>{lead.replace(/<br\s*\/?\s*>/g,'\n')}</Txt>}
  </Box>;
}
// The scrolled ruling is an overlay, not a border, so it appears instantly (C-02) without nudging the wordmark by a
// hairline as the bar's content box shrinks.
export function TopBar({screen,scrolled=false,system=false}: {screen:string;scrolled?:boolean;system?:boolean}) {
 return <Box testID={`c-${screen}-topbar`} style={{height:t.layout.topBarHeight,paddingHorizontal:t.layout.screenInsetX,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:t.role.surface.bar}}>
   <Txt role="wordmark" accessibilityRole={screen==='today'?'header':undefined}>Form</Txt>{system&&<Txt role="labelSm">System</Txt>}
   {scrolled&&<View testID={`c-${screen}-topbar-rule`} pointerEvents="none" accessible={false} importantForAccessibility="no" style={{position:'absolute',left:t.space.none,right:t.space.none,bottom:t.space.none,height:t.border.hairline,backgroundColor:t.role.line.ruling}}/>}
 </Box>;
}
// The highlighter swipe. `afterTick` is the confirmation order: the row's tick draws first and the swipe starts once
// it has landed (craft.confirm), so the eye reads "done", then "this is what was recorded" instead of two marks
// arriving at once. Reduce Motion keeps the order as two short fades and drops the travel.
export function Mark({children,role='entryMd',active=true,fresh=false,afterTick=false,testID,tone='primary',phase}: {children:string;role?:TypeRole;active?:boolean;fresh?:boolean;afterTick?:boolean;testID?:string;tone?:TextTone;phase?:'hidden'|'drawing'|'shown'|'receding'}) {
 const env=useMargin();const [box,setBox]=useState({width:0,height:0});
 const progress=useSharedValue(phase==='receding'?1:active&&!fresh?1:0);
 const lineHeight=env.webLarge?t.accessibilityType[role].line_height:t.type[role].lineHeight;
 useEffect(()=>{
  if((fresh||phase==='drawing')&&active)progress.value=t.motion.scale.swipeFrom;
  if(phase==='receding')progress.value=1;
  const visible=active&&phase!=='hidden'&&phase!=='receding';
  const sweep=withTiming(visible?1:0,{duration:env.reducedMotion?t.motion.duration.reducedFade:visible?t.motion.duration.swipe:t.motion.duration.tick,easing:visible?easingOut:easingStandard});
  progress.value=visible&&fresh&&afterTick?withDelay(env.reducedMotion?craft.confirm.sweepAfterTickReduced:craft.confirm.sweepAfterTick,sweep):sweep;
 },[active,fresh,afterTick,phase,env.reducedMotion,progress]);
 const animation=useAnimatedStyle(()=>({opacity:env.reducedMotion?progress.value:1,transform:[{scaleX:env.reducedMotion?1:progress.value}]}));
 return <View style={{alignSelf:'flex-start',maxWidth:'100%'}}>
   <Animated.View pointerEvents="none" accessible={false} importantForAccessibility="no" style={[{position:'absolute',left:-t.size.swipeOverhangX,top:lineHeight*t.mark.swipeTop,width:box.width+t.size.swipeOverhangX*t.space.hair,height:lineHeight*(t.mark.swipeBottom-t.mark.swipeTop),transformOrigin:'left center'},animation]}>
    <View style={{transform:[{skewX:`${t.mark.swipeSkewDegrees}deg`}],width:'100%',height:'100%'}}><Svg width="100%" height="100%"><Rect width="100%" height="100%" fill={t.role.mark.highlight}/></Svg></View>
   </Animated.View>
   <Txt role={role} tone={tone} testID={testID} onLayout={e=>setBox(e.nativeEvent.layout)} onTextLayout={e=>{const first=e.nativeEvent.lines[0];if(first)setBox({width:first.width,height:first.height});}}>{children}</Txt>
 </View>;
}

export type GutterState = 'default'|'current'|'done'|'muted'|'speaker'|'disabled';
export function Gutter({word,value,state='default',speaker=false,compact=false,mark=false}: {word?:string;value?:React.ReactNode;state?:GutterState;speaker?:boolean;compact?:boolean;mark?:boolean}) {
 const {stacked}=useMargin();
 const tone:TextTone=state==='current'||state==='speaker'?'accent':state==='muted'?'tertiary':state==='disabled'?'disabled':'secondary';
 const valueTone:TextTone=speaker?'tertiary':state==='current'?'accent':state==='muted'?'tertiary':state==='disabled'?'disabled':'primary';
 return <View style={stacked ? {flexDirection:'row',alignItems:'baseline',gap:t.space.xs,marginLeft:t.layout.stackedMarginContentLeft,marginBottom:t.space.xs} : {position:'absolute',left:t.layout.gutterLeft,width:t.layout.gutterWidth,top:compact?t.space.none:t.space.sm}}>
   {!!word&&<Txt role="labelSm" tone={tone}>{word}</Txt>}
   {value!==undefined&&<View style={{marginTop:stacked||compact?t.space.none:speaker?t.space.xxs:t.space.hair}}>{mark?<Mark role="figureGutter" fresh tone={valueTone}>{String(value)}</Mark>:<Txt role={speaker?'entrySm':'figureGutter'} tone={valueTone}>{value}</Txt>}{state==='current'&&!stacked&&<View style={{width:t.size.tabIndicatorWidth,height:t.size.currentDayUnderline,marginTop:t.space.hair,backgroundColor:t.role.line.selected}}/>}</View>}
 </View>;
}
export function MarginRow({word,value,gutterState='default',children,ruled=false,cue=false,testID,label,style,compact=false,pin=false,marked=false,nodeRef}:React.PropsWithChildren<{word?:string;value?:React.ReactNode;gutterState?:GutterState;ruled?:boolean;cue?:boolean;testID?:string;label?:string;style?:StyleProp<ViewStyle>;compact?:boolean;pin?:boolean;marked?:boolean;nodeRef?:(node:View|null)=>void}>) {
 const {stacked}=useMargin();
 return <Box testID={testID} nodeRef={nodeRef} accessible={!!label} accessibilityLabel={label} style={[{minHeight:cue?t.space.xxl:compact?t.space.none:t.size.rowLogMin,paddingTop:cue?t.space.xxs:compact?t.space.none:t.space.sm,paddingBottom:cue?t.space.xxs:compact?t.space.none:t.render.rowPadBottom},style]}>
   {(word||value!==undefined)&&<Gutter word={word} value={value} state={gutterState} speaker={gutterState==='speaker'} compact={compact||cue} mark={marked}/>}
   <Content>{children}</Content>
   {pin&&<View pointerEvents="none" accessible={false} importantForAccessibility="no" style={{position:'absolute',left:stacked?t.space.md:t.render.pinLeft,top:t.render.pinTop,width:t.size.notePin,height:t.size.notePin,backgroundColor:t.role.line.margin}}/>}
   {ruled&&<View pointerEvents="none" accessible={false} importantForAccessibility="no" style={{position:'absolute',left:stacked?t.layout.stackedMarginContentLeft:t.layout.contentLeft,right:t.layout.contentRightInset,bottom:t.space.none,height:t.border.hairline,backgroundColor:t.role.line.ruling}}/>}
 </Box>;
}
export type ControlState='default'|'pressed'|'disabled'|'focus';
// C-08 / C-09 / C-10 / C-19 press: scale to motion.scale.press with the pressed color. The scale starts from the
// press handlers themselves, on the frame the finger lands, rather than after a state update and effect; the pressed
// color comes from Pressable's own pressed state. Reduce Motion and text actions: color only, no scale.
export function Button({label,onPress,testID,kind='primary',disabled=false,caution=false,style,visualState='default',icon}: {label:string;onPress?:()=>void;testID?:string;kind?:'primary'|'secondary'|'text'|'chip';disabled?:boolean;caution?:boolean;style?:StyleProp<ViewStyle>;visualState?:ControlState;icon?:IconName}) {
 const {reducedMotion}=useMargin();const [focus,setFocus]=useState(false);
 const scale=useSharedValue(1);const frame=useFrame<View>(testID);
 const off=disabled||visualState==='disabled',scales=!reducedMotion&&kind!=='text';
 const press=(down:boolean)=>{scale.value=withTiming(down&&scales?t.motion.scale.press:1,{duration:t.motion.duration.press,easing:easingOut});};
 const pressRef=useRef(press);pressRef.current=press;
 useEffect(()=>{pressRef.current(visualState==='pressed');},[visualState,scales]);
 const motion=useAnimatedStyle(()=>({transform:[{scale:scale.value}]}));
 const primary=kind==='primary',secondary=kind==='secondary',text=kind==='text';
 const color=off?(primary?t.role.action.primaryLabelDisabled:t.role.text.disabled):caution?t.role.text.error:primary?t.role.action.primaryLabel:kind==='chip'?t.role.text.primary:t.role.text.accent;
 const fill=(down:boolean)=>primary?(off?t.role.action.primaryBgDisabled:down?t.role.action.primaryBgPressed:t.role.action.primaryBg):down?(caution?t.role.surface.error:t.role.surface.pressed):undefined;
 return <Animated.View style={[{alignSelf:text?'flex-start':'stretch'},style,motion]}>
  <Pressable {...frame} testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:off}} disabled={off} onPress={onPress} onPressIn={()=>press(true)} onPressOut={()=>press(false)} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} style={({pressed})=>[{
    minHeight:primary?t.size.buttonPrimaryHeight:secondary?t.size.buttonSecondaryHeight:t.size.touchMin,minWidth:t.size.touchMin,
    paddingHorizontal:text?t.space.none:kind==='chip'?t.space.sm:secondary?t.space.md:t.space.lg,paddingVertical:primary||secondary?t.space.sm:t.space.xs,
    borderRadius:text?t.radius.xs:kind==='chip'?t.radius.xs:t.radius.sm,borderCurve:'continuous',
    borderWidth:secondary||kind==='chip'?t.border.control:t.space.none,
    borderColor:off?t.role.text.disabled:caution?t.role.text.error:secondary?t.role.action.secondaryBorder:t.role.line.control,
    backgroundColor:fill(pressed||visualState==='pressed'),
    justifyContent:'center',alignItems:text?'flex-start':'center',flexDirection:'row',gap:t.space.xxs,
  },(focus||visualState==='focus')&&focusStyle]}>
    {icon&&<Icon name={icon} size={t.size.iconSm} color={color}/>}
    <Txt role={primary||secondary?'labelLg':'labelMd'} style={{color,textAlign:text?'left':'center',textDecorationLine:text&&!off?'underline':'none',flexShrink:1}}>{label}</Txt>
  </Pressable>
 </Animated.View>;
}
export function Note({children,testID,startsSection=false}:React.PropsWithChildren<{testID?:string;startsSection?:boolean}>) {
 return <MarginRow compact pin testID={testID} label={`Coach note: ${children}`} style={{marginTop:startsSection?t.space.none:t.space.lg,minHeight:startsSection?t.size.rowLogMin:t.space.none}}><Txt role="noteMd" tone="note">{children}</Txt></MarginRow>;
}
export function Notice({text,undo,testID}: {text:string;undo?:()=>void;testID?:string}) {
 const {reducedMotion}=useMargin(); const value=useSharedValue(0);
 useEffect(()=>{value.value=0;value.value=withTiming(1,{duration:reducedMotion?t.motion.duration.reducedFade:t.motion.duration.swipe,easing:easingOut});},[text,reducedMotion,value]);
 const animation=useAnimatedStyle(()=>({opacity:value.value,transform:[{translateY:reducedMotion?t.space.none:(1-value.value)*t.motion.distance.noticeFrom}]}));
 return <Content style={{marginTop:t.space.sm,marginBottom:t.space.md}}><Animated.View style={animation}><Txt accessibilityRole="alert">{text}</Txt>{undo&&<Button kind="text" label="Undo" testID={testID} onPress={undo}/>}</Animated.View></Content>;
}
// Row expand / collapse (§8): height and body opacity together over motion.duration.expand, so rows below glide
// instead of jumping. The body is measured at its natural height inside the clipped container. A disclosure that
// mounts open keeps its natural height until it first changes. Reduce Motion: instant height, 120 ms opacity.
export function Disclosure({open,children}:React.PropsWithChildren<{open:boolean}>) {
 const {reducedMotion}=useMargin();const [shown,setShown]=useState(open);
 const progress=useSharedValue(open?1:0),natural=useSharedValue(0),sized=useSharedValue(!open),mounted=useRef(false);
 useEffect(()=>{
  if(!mounted.current){mounted.current=true;return;}
  if(open)setShown(true);
  sized.value=true;
  progress.value=withTiming(open?1:0,{duration:reducedMotion?t.motion.duration.reducedFade:t.motion.duration.expand,easing:open?easingOut:easingStandard},finished=>{if(finished&&!open)scheduleOnRN(setShown,false);});
 },[open,reducedMotion,progress,sized]);
 const motion=useAnimatedStyle(()=>reducedMotion||!sized.value?{opacity:progress.value}:{opacity:progress.value,height:natural.value*progress.value,overflow:'hidden'});
 return shown?<Animated.View testID="c-disclosure" style={motion}><View onLayout={e=>{natural.value=e.nativeEvent.layout.height;}}>{children}</View></Animated.View>:null;
}
