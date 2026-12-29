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
export async function openRiderMap(node,status,job,key){
  const maps=await loadMaps(key);
  const {Map}=await maps.importLibrary('maps');
  if(!node.isConnected)return null;
  const pickup=validPoint(job?.pickup)?{lat:job.pickup.lat,lng:job.pickup.lng}:null;
  const map=new Map(node,{center:pickup||defaultCenter,zoom:pickup?16:13,disableDefaultUI:true,zoomControl:false,gestureHandling:'greedy',mapTypeControl:false,streetViewControl:false,styles:[
    {elementType:'geometry',stylers:[{color:'#16231e'}]},{elementType:'labels.text.stroke',stylers:[{color:'#17241c'}]},
    {elementType:'labels.text.fill',stylers:[{color:'#c4d4c1'}]},{featureType:'road',elementType:'geometry',stylers:[{color:'#536556'}]},
    {featureType:'road',elementType:'geometry.stroke',stylers:[{color:'#29392e'}]},{featureType:'water',elementType:'geometry',stylers:[{color:'#112b37'}]},
    {featureType:'poi.park',elementType:'geometry',stylers:[{color:'#243f27'}]}
  ]});
  let closed=false,gpsMarker=null,line=null,routeEpoch=0;
  const target=pickup?new maps.Marker({map,position:pickup,label:'P',title:'Customer pickup'}):null;
  status(pickup?'Customer pickup shown. Finding your location…':'Map loaded');
  return {map,async showLocation(position){
    const p={lat:position.latitude,lng:position.longitude};
    if(closed||!validPoint(p))return null;
    if(!gpsMarker)gpsMarker=new maps.Marker({map,position:p,title:'Your position',icon:{path:maps.SymbolPath.CIRCLE,fillColor:'#b7f522',fillOpacity:1,strokeColor:'#fff',strokeWeight:2,scale:7}});else gpsMarker.setPosition(p);
    if(!pickup){map.panTo(p);map.setZoom(15);return null}
    const epoch=++routeEpoch;line?.setMap(null);line=null;
    const bounds=new maps.LatLngBounds();bounds.extend(p);bounds.extend(pickup);map.fitBounds(bounds,65);
    status('Calculating route to customer…');
    try{
      const {Route}=await maps.importLibrary('routes');
      const res=await Route.computeRoutes({origin:p,destination:pickup,travelMode:'DRIVING',fields:['path','viewport','durationMillis','distanceMeters']});
      if(closed||epoch!==routeEpoch)return null;
      const r=res.routes?.[0],eta=etaFromRoute(r);
      if(!eta)throw Error('No road estimate');
      if(r.path?.length)line=new maps.Polyline({map,path:r.path,strokeColor:'#b7f522',strokeOpacity:.96,strokeWeight:6});
      if(r.viewport)map.fitBounds(r.viewport,55);
      status('Estimated road route to pickup');
      return eta;
    }catch{if(!closed&&epoch===routeEpoch)status('Pickup shown. Road time is unavailable; refresh your location to try again.');return null}
  },close(){closed=true;routeEpoch++;target?.setMap(null);gpsMarker?.setMap(null);line?.setMap(null)}};
}
