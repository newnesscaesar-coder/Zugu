const repo='newnesscaesar-coder/Zugu';
export const releasePattern=/^rider-android-(\d+)$/;
export function selectRiderRelease(releases,installedBuild){
  if(!Array.isArray(releases))throw Error('Unexpected update service response');
  const eligible=[];
  for(const release of releases){
    if(release.draft||release.prerelease)continue;
    const match=releasePattern.exec(release.tag_name||'');if(!match)continue;
    const version=Number(match[1]);
    if(!Number.isSafeInteger(version)||version<1)continue;
    const url='https://github.com/'+repo+'/releases/download/'+release.tag_name+'/Zugu-Rider.apk';
    if(!release.assets?.some(a=>a.name==='Zugu-Rider.apk'&&a.browser_download_url===url))continue;
    eligible.push({version,url,tag:release.tag_name});
  }
  eligible.sort((a,b)=>b.version-a.version);
  return {published:eligible[0]||null,available:eligible[0]?.version>installedBuild?eligible[0]:null};
}
export async function fetchRiderRelease(installedBuild,fetcher=fetch){
  const releases=[];
  // Rider tags are separate from customer releases; do not use /releases/latest.
  for(let page=1;page<=3;page++){
    const r=await fetcher('https://api.github.com/repos/'+repo+'/releases?per_page=100&page='+page,{cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw Error('Update service is unavailable');
    const list=await r.json();if(!Array.isArray(list))throw Error('Invalid release feed');
    releases.push(...list);if(list.length<100)break;
  }
  return selectRiderRelease(releases,installedBuild);
}

// Independent of sign-in. Remember a visible prompt only for the current app session.
export function shouldPromptUpdate(release,{manual=false,modalOpen=false,shownTag=null}={}){
  return !!release&&!modalOpen&&(manual||shownTag!==release.tag);
}
