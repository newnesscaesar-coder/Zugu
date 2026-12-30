export const EXIT_WINDOW_MS=2000;

// Only two consecutive Back presses at the signed-in home screen may exit.
export function createBackNavigation(now=()=>performance.now()){
 let firstPress=null;
 const reset=()=>{firstPress=null};
 return {reset,press({modalOpen,menuOpen,signedIn,authMode,tab}){
  if(modalOpen){reset();return {type:'close-modal'}}
  if(menuOpen){reset();return {type:'close-menu'}}
  // Preserve Android's normal exit from the sign-in root, and return from signup.
  if(!signedIn){reset();return {type:authMode==='signup'?'sign-in':'exit'}}
  if(tab!=='home'){
   reset();return {type:'navigate',tab:tab==='settings'?'profile':tab==='updates'?'settings':'home'};
  }
  const at=now();
  if(firstPress!==null&&at>=firstPress&&at-firstPress<=EXIT_WINDOW_MS){reset();return {type:'exit'}}
  firstPress=at;
  return {type:'prompt'};
 }};
}
