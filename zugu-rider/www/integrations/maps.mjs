import {validPoint,etaFromRoute} from './dispatch-model.mjs';
// Real in-app Google Maps, with assigned customer pickup and foreground GPS.
let loading;
export function loadMaps(key){
  if(window.google?.maps?.importLibrary)return Promise.resolve(window.google.maps);
  if(!key)return Promise.reject(Error('Google Maps is not configured.'));
  if(loading)return loading;
  loading=new Promise((resolve,reject)=>{
    const s=document.createElement('script');let timer;
    const finish=err=>{clearTimeout(timer);delete window.__riderMapsReady;if(err){s.remove();loading=null;reject(err)}else resolve(window.google.maps)};
    timer=setTimeout(()=>finish(Error('Google Maps did not load. Check your connection.')),15000);
    window.__riderMapsReady=()=>finish();
    s.async=true;s.onerror=()=>finish(Error('Google Maps could not load.'));
    s.src='https://maps.googleapis.com/maps/api/js?key='+encodeURIComponent(key)+'&v=weekly&loading=async&callback=__riderMapsReady';
    document.head.append(s);
  });
  return loading;
}
export const defaultCenter={lat:0.3476,lng:32.5825};
// Even a pickup a few metres away needs enough surrounding streets for navigation.
const MAX_NAVIGATION_ZOOM=17;
function pickupPadding(node){
  const width=node.clientWidth||320,height=node.clientHeight||320;
  return {top:Math.min(124,Math.floor(height*.36)),right:Math.min(70,Math.floor(width*.22)),bottom:Math.min(48,Math.floor(height*.18)),left:Math.min(40,Math.floor(width*.16))};
}
export async function openRiderMap(node,status,job,key){
  const maps=await loadMaps(key);
  const {Map}=await maps.importLibrary('maps');
  if(!node.isConnected)return null;
  const pickup=validPoint(job?.pickup)?{lat:job.pickup.lat,lng:job.pickup.lng}:null;
  const map=new Map(node,{center:pickup||defaultCenter,zoom:pickup?15:13,maxZoom:MAX_NAVIGATION_ZOOM,disableDefaultUI:true,zoomControl:false,gestureHandling:'greedy',mapTypeId:'roadmap',mapTypeControl:false,streetViewControl:false});
  let closed=false,gpsMarker=null,line=null,lastRouteAt=0,lastEta=null,lastPosition=null,routeViewport=null,pendingRoute=null;
  const target=pickup?new maps.Marker({map,position:pickup,label:'P',title:'Customer pickup',zIndex:20}):null;

  // Routes are snapped onto the road network. Their viewport may exclude the
  // original GPS position and pickup marker, so always include both endpoints.
  function fitPickup(){
    if(closed||!pickup||!lastPosition)return;
    const bounds=new maps.LatLngBounds();
    bounds.extend(lastPosition);
    bounds.extend(pickup);
    if(routeViewport)bounds.union(routeViewport);
    map.fitBounds(bounds,pickupPadding(node));
  }
  // The map gets shorter when booking details expand and taller when collapsed.
  let width=node.clientWidth,height=node.clientHeight;
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{
    if(width===node.clientWidth&&height===node.clientHeight)return;
    width=node.clientWidth;height=node.clientHeight;
    if(width&&height)fitPickup();
  }):null;
  observer?.observe(node);
  status(pickup?'Customer pickup shown. Finding your location…':'Map loaded');
  return {map,async showLocation(position,{recenter=false}={}){
    const p={lat:position.latitude,lng:position.longitude};
    if(closed||!validPoint(p))return null;
    lastPosition=p;
    if(!gpsMarker)gpsMarker=new maps.Marker({map,position:p,title:'Your position',zIndex:10,icon:{path:maps.SymbolPath.CIRCLE,fillColor:'#b7f522',fillOpacity:1,strokeColor:'#20431c',strokeWeight:3,scale:10}});else gpsMarker.setPosition(p);
    if(!pickup){map.panTo(p);map.setZoom(15);return null}
    if(recenter)fitPickup();
    if(pendingRoute)return pendingRoute;
    if(Date.now()-lastRouteAt<45000&&(!recenter||lastEta))return lastEta;
    lastRouteAt=Date.now();
    routeViewport=null;
    fitPickup();
    status('Calculating route to customer…');
    pendingRoute=(async()=>{
      try{
        const {Route}=await maps.importLibrary('routes');
        const res=await Route.computeRoutes({origin:p,destination:pickup,travelMode:'DRIVING',fields:['path','viewport','durationMillis','distanceMeters']});
        if(closed)return null;
        const r=res.routes?.[0],eta=etaFromRoute(r);
        if(!eta)throw Error('No road estimate');
        line?.setMap(null);line=null;
        if(r.path?.length)line=new maps.Polyline({map,path:r.path,strokeColor:'#237a3c',strokeOpacity:.95,strokeWeight:6});
        routeViewport=r.viewport||null;
        fitPickup();
        status('Estimated road route to pickup');
        lastEta=eta;return eta;
      }catch{
        lastEta=null;line?.setMap(null);line=null;routeViewport=null;
        if(!closed){fitPickup();status('Pickup shown. Road time is unavailable; refresh your location to try again.')}
        return null;
      }finally{pendingRoute=null}
    })();
    return pendingRoute;
  },close(){closed=true;observer?.disconnect();target?.setMap(null);gpsMarker?.setMap(null);line?.setMap(null)}};
}

