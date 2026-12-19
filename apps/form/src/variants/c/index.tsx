import React, { useCallback, useEffect, useReducer, useState } from 'react';
import { AccessibilityInfo, KeyboardAvoidingView, Platform, ScrollView, StatusBar, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { VariantProps } from '../../types';
import { Box, TopBar } from './primitives';
import { HomeArea, ResetSheet, Tabs, WebStatus } from './navigation';
import { Today, Plan, Workout, Coach, Progress, WorkoutRail } from './screens';
import { Showcase } from './showcase';
import { MarginEnvironment, t, useMarginEnvironment } from './theme';
import { craft } from './crafttokens';
import { MarginScrollTargets, useMarginScroll } from './scroll';
import { initialState as createInitial, reducer, confirmedCount, movements, type Action } from './model';
import { fixtures as F } from './generatedfixtures';
import { installCaptureHook } from './capture';

/** Workout actions that turn the page to a different movement or the saved log; the page returns to its top. */
const turnsWorkoutPage: readonly Action['type'][] = ['next', 'prev', 'skip', 'save', 'reset-confirm'];

export default function VariantApp({initialScreen='today',initialState='default',showcase=false,onScreenChange}:VariantProps) {
 const [state,dispatch]=useReducer(reducer,undefined,()=>createInitial(initialScreen,initialState));
 const [width,setWidth]=useState<number>(t.render.phoneWidth);
 const env=useMarginEnvironment(width),insets=useSafeAreaInsets();
 const scroll=useMarginScroll(state.screen,env.reducedMotion);
 useEffect(()=>{installCaptureHook();},[]);
 const act=useCallback((action:Action)=>{
   // Tapping the tab you are on returns its page to the top, as on iOS; nothing else changes.
   if(action.type==='tab'&&action.screen===state.screen){scroll.toTop();return;}
   const next=reducer(state,action);if(next===state)return;
   const reply=action.type==='chip'?F.coach.suggestions.find(c=>c.id===action.id)?.coach:action.type==='send'?F.coach.freeNoteReply:undefined;
   if(reply)scroll.revealEntry(`c-coach-entry-${state.entries.length+F.coach.opening.length}`);
   dispatch(action);
   if(action.type==='tab'){scroll.leave(state.screen,action.screen);onScreenChange?.(action.screen);}
   if(turnsWorkoutPage.includes(action.type))scroll.toTop();
   if(reply)AccessibilityInfo.announceForAccessibility(`Coach: ${reply}`);
   if(action.type==='confirm'){
     const movement=movements(state)[state.movementIndex],n=(state.confirmed[movement.id]?.length??0)+1;
     AccessibilityInfo.announceForAccessibility(`Set ${n} confirmed: ${state.draftSet.reps} reps at ${state.draftSet.loadKg} kilograms.`);
   }
   if(action.type==='undo-set')AccessibilityInfo.announceForAccessibility(`Set ${state.confirmed[movements(state)[state.movementIndex].id]?.length??0} removed.`);
   if(action.type==='undo-notice'||action.type==='draft'&&action.operation==='undo')AccessibilityInfo.announceForAccessibility('Undone.');
   if(action.type==='draft'&&action.operation==='apply')AccessibilityInfo.announceForAccessibility(F.coach.drafts[action.key].applied);
   if(Platform.OS==='ios'&&(action.type==='confirm'||action.type==='save'||action.type==='draft'&&action.operation==='apply'))void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
 },[state,onScreenChange,scroll]);
 const Screen={today:Today,plan:Plan,workout:Workout,coach:Coach,progress:Progress}[state.screen];
 return <MarginEnvironment.Provider value={env}><Box testID={showcase?'c-showcase-screen':`c-${state.screen}-screen`} onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{flex:1,backgroundColor:t.role.surface.page,paddingTop:Platform.OS==='web'?t.space.none:insets.top}}>
   <StatusBar barStyle="dark-content"/><WebStatus/><TopBar screen={showcase?'showcase':state.screen} scrolled={scroll.scrolled} system={showcase}/>
   <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1}}>
    <ScrollView ref={scroll.scrollRef} testID="c-scroll" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" onLayout={scroll.onViewportLayout} onScroll={scroll.onScroll} onScrollBeginDrag={scroll.onScrollBeginDrag} onScrollEndDrag={scroll.onScrollEnd} onMomentumScrollEnd={scroll.onScrollEnd} onContentSizeChange={scroll.onContentSizeChange} scrollEventThrottle={craft.scroll.eventThrottle} contentContainerStyle={{paddingBottom:t.layout.scrollBottomPad}}>
      <MarginScrollTargets.Provider value={scroll.registry}><View ref={scroll.contentRef} testID="c-scroll-content" collapsable={false} onLayout={scroll.onContentLayout}>
       {showcase?<Showcase/>:<Screen state={state} act={act}/>}
      </View></MarginScrollTargets.Provider>
    </ScrollView>
    {!showcase&&state.screen==='workout'&&<WorkoutRail state={state} act={act}/>}
   </KeyboardAvoidingView>
   {!showcase&&<Tabs screen={state.screen} onChange={screen=>act({type:'tab',screen})}/>}<HomeArea/>
   <ResetSheet visible={state.sheet} count={confirmedCount(state)} onKeep={()=>act({type:'reset-close'})} onConfirm={()=>act({type:'reset-confirm'})}/>
 </Box></MarginEnvironment.Provider>;
}
