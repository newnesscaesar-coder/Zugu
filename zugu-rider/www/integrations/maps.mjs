// Real in-app Google Maps; sample trip coordinates are approximate landmarks, never live customer locations.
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
const demoLandmarks=[
 [{lat:0.33773,lng:32.58744},{lat:0.33434,lng:32.56857}],
 [{lat:0.3384,lng:32.57515},{lat:0.3551,lng:32.6166}],
 [{lat:0.3264,lng:32.6034},{lat:0.3107,lng:32.6172}],
 [{lat:0.3628,lng:32.5792},{lat:0.3827,lng:32.6543}],
 [{lat:0.3247,lng:32.6127},{lat:0.3516,lng:32.6893}],
 [{lat:0.3155,lng:32.5812},{lat:0.3155,lng:32.5812}]
];
export function demoPoints(job){let n=Number(/^DEMO-(\d+)$/.exec(job?.id||'')?.[1]);return Number.isSafeInteger(n)&&n>0?demoLandmarks[(n-1)%demoLandmarks.length]:null}
export async function openRiderMap(node,status,job,key){
  const maps=await loadMaps(key);
  const {Map}=await maps.importLibrary('maps');
  if(!node.isConnected)return null;
  const map=new Map(node,{center:defaultCenter,zoom:13,disableDefaultUI:true,zoomControl:false,gestureHandling:'greedy',mapTypeControl:false,streetViewControl:false,styles:[
    {elementType:'geometry',stylers:[{color:'#16231e'}]},{elementType:'labels.text.stroke',stylers:[{color:'#17241c'}]},
    {elementType:'labels.text.fill',stylers:[{color:'#c4d4c1'}]},{featureType:'road',elementType:'geometry',stylers:[{color:'#536556'}]},
    {featureType:'road',elementType:'geometry.stroke',stylers:[{color:'#29392e'}]},{featureType:'water',elementType:'geometry',stylers:[{color:'#112b37'}]},
    {featureType:'poi.park',elementType:'geometry',stylers:[{color:'#243f27'}]}
  ]});
  status('Map loaded');
  const points=demoPoints(job);
  let markers=[],line=null;
  if(points){
    const a=new maps.Marker({map,position:points[0],label:'P',title:'Demo pickup'});markers.push(a);
    const b=new maps.Marker({map,position:points[1],label:'D',title:'Demo destination'});markers.push(b);
    const bounds=new maps.LatLngBounds();points.forEach(p=>bounds.extend(p));map.fitBounds(bounds,55);
    if(job.km>0){
      try{const {Route}=await maps.importLibrary('routes');const res=await Route.computeRoutes({origin:points[0],destination:points[1],travelMode:'DRIVING',fields:['path','viewport']});if(!node.isConnected)return null;const x=res.routes?.[0];if(!x)throw Error();line=new maps.Polyline({map,path:x.path,strokeColor:'#b7f522',strokeOpacity:.96,strokeWeight:6});if(x.viewport)map.fitBounds(x.viewport,50);status('Sample route');}catch{status('Sample pickup and destination · Road route unavailable');}
    }else{map.setCenter(points[0]);map.setZoom(15);status('Sample collection point');}
  }
  let gpsMarker=null;
  return {map,showLocation(position){const p={lat:position.latitude,lng:position.longitude};if(!gpsMarker)gpsMarker=new maps.Marker({map,position:p,title:'Your position',icon:{path:maps.SymbolPath.CIRCLE,fillColor:'#b7f522',fillOpacity:1,strokeColor:'#fff',strokeWeight:2,scale:7}});else gpsMarker.setPosition(p);map.panTo(p);map.setZoom(15);},close(){markers.forEach(m=>m.setMap(null));if(gpsMarker)gpsMarker.setMap(null);if(line)line.setMap(null)}};
}
