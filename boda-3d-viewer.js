(function () {
  'use strict';
  var cachedModels = {};
  var vertexShader = 'attribute vec3 aPosition; attribute vec3 aNormal; uniform mat4 uMvp; uniform mat4 uModel; varying vec3 vNormal; void main(){ vNormal=normalize(mat3(uModel)*aNormal); gl_Position=uMvp*vec4(aPosition,1.0); }';
  var fragmentShader = 'precision mediump float; uniform vec4 uBaseColor; uniform float uMetallic; varying vec3 vNormal; void main(){ vec3 n=normalize(vNormal); vec3 l=normalize(vec3(-0.48,0.82,0.78)); float diffuse=max(dot(n,l),0.0); float light=0.34+0.74*diffuse; float shine=pow(max(dot(reflect(-l,n),normalize(vec3(0.2,0.55,1.0))),0.0),28.0)*uMetallic*0.24; gl_FragColor=vec4(uBaseColor.rgb*light+shine,uBaseColor.a); }';
  function compile(gl, type, source) {
    var shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)||'3D shader failed');
    return shader;
  }
  function mat4Mul(a,b) {
    var o=new Float32Array(16);
    for(var c=0;c<4;c++)for(var r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];
    return o;
  }
  function localMatrix(node) {
    if(node.matrix)return new Float32Array(node.matrix);
    var t=node.translation||[0,0,0],q=node.rotation||[0,0,0,1],s=node.scale||[1,1,1],x=q[0],y=q[1],z=q[2],w=q[3];
    var x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
    return new Float32Array([
      (1-(yy+zz))*s[0],(xy+wz)*s[0],(xz-wy)*s[0],0,
      (xy-wz)*s[1],(1-(xx+zz))*s[1],(yz+wx)*s[1],0,
      (xz+wy)*s[2],(yz-wx)*s[2],(1-(xx+yy))*s[2],0,
      t[0],t[1],t[2],1
    ]);
  }
  function translateMatrix(m,x,y,z) { var o=new Float32Array(m);o[12]+=x;o[13]+=y;o[14]+=z;return o; }
  function rotationY(a) { var c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]); }
  function perspective(fovy,aspect,near,far) { var f=1/Math.tan(fovy/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]); }
  function lookAt(eye,center,up) {
    var z=norm([eye[0]-center[0],eye[1]-center[1],eye[2]-center[2]]),x=norm(cross(up,z)),y=cross(z,x);
    return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
  }
  function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
  function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
  function norm(v){var n=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/n,v[1]/n,v[2]/n]}
  function getModel(type) {
    if(!cachedModels[type])cachedModels[type]=fetch('assets/boda-'+type+'.glb').then(function(r){if(!r.ok)throw new Error('Model unavailable');return r.arrayBuffer()}).then(parseGlb);
    return cachedModels[type];
  }
  function parseGlb(buffer) {
    var view=new DataView(buffer),jsonLen=view.getUint32(12,true),json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLen)));
    var binStart=20+jsonLen+8;
    function accessor(index) {
      var a=json.accessors[index],b=json.bufferViews[a.bufferView],size={5121:1,5123:2,5125:4,5126:4}[a.componentType],count={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type];
      var offset=binStart+(b.byteOffset||0)+(a.byteOffset||0),stride=b.byteStride||size*count,Type={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
      if(stride===size*count)return new Type(buffer,offset,a.count*count);
      var out=new Type(a.count*count),bytes=new DataView(buffer);for(var i=0;i<a.count;i++)for(var j=0;j<count;j++)out[i*count+j]=a.componentType===5126?bytes.getFloat32(offset+i*stride+j*size,true):a.componentType===5123?bytes.getUint16(offset+i*stride+j*size,true):a.componentType===5121?bytes.getUint8(offset+i*stride+j*size):bytes.getUint32(offset+i*stride+j*size,true);return out;
    }
    return {json:json,accessor:accessor};
  }
  function initViewer(canvas,type) {
    var gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false})||canvas.getContext('experimental-webgl',{alpha:true,antialias:true});
    if(!gl)throw new Error('WebGL unavailable');
    var program=gl.createProgram();gl.attachShader(program,compile(gl,gl.VERTEX_SHADER,vertexShader));gl.attachShader(program,compile(gl,gl.FRAGMENT_SHADER,fragmentShader));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||'3D program failed');
    var loc={position:gl.getAttribLocation(program,'aPosition'),normal:gl.getAttribLocation(program,'aNormal'),mvp:gl.getUniformLocation(program,'uMvp'),model:gl.getUniformLocation(program,'uModel'),color:gl.getUniformLocation(program,'uBaseColor'),metallic:gl.getUniformLocation(program,'uMetallic')};
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.clearColor(1,1,1,0);
    var state={angle:0,dragX:null,pauseUntil:0,last:performance.now(),draws:[],rootMatrices:[],gl:gl,program:program,loc:loc};
    canvas.__zrModel=state;
    canvas.setAttribute('aria-label','Interactive 3D '+(type==='electric'?'electric':'standard')+' boda motorcycle. Drag to rotate through every angle.');
    getModel(type).then(function(model){
      var gl=state.gl,meshes=model.json.meshes||[],materials=model.json.materials||[],nodeMatrices={};
      function visit(index,parent) {
        var node=model.json.nodes[index],world=mat4Mul(parent,localMatrix(node));nodeMatrices[index]=world;
        if(node.mesh!==undefined){var mesh=meshes[node.mesh];mesh.primitives.forEach(function(p){
          var pos=model.accessor(p.attributes.POSITION),nor=model.accessor(p.attributes.NORMAL),idx=model.accessor(p.indices);var pb=gl.createBuffer(),nb=gl.createBuffer(),ib=gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER,pb);gl.bufferData(gl.ARRAY_BUFFER,pos,gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,nor,gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
          var mat=materials[p.material]||{},pbr=mat.pbrMetallicRoughness||{};state.draws.push({position:pb,normal:nb,index:ib,count:idx.length,indexType:idx instanceof Uint32Array?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,color:pbr.baseColorFactor||[.5,.5,.5,1],metallic:pbr.metallicFactor||0,world:world});
        });}
        (node.children||[]).forEach(function(child){visit(child,world)});
      }
      (model.json.scenes[model.json.scene||0].nodes||[]).forEach(function(i){visit(i,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));});
      state.ready=true;draw();
    }).catch(function(error){console.warn('Could not load 3D boda mesh:',error);fallback(canvas,type)});
    var previousFrame=0;
    function draw(now) {
      if(!canvas.isConnected)return;
      if(!state.ready)return;
      var w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
      var dpr=Math.min(window.devicePixelRatio||1,2);var pw=Math.round(w*dpr),ph=Math.round(h*dpr);if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;gl.viewport(0,0,pw,ph);}
      var delta=Math.min(50,(now||performance.now())-state.last);state.last=now||performance.now();
      if(state.dragX===null&&Date.now()>state.pauseUntil&&!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches))state.angle+=delta*.00105;
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
      var proj=perspective(0.57,pw/ph,.1,40),view=lookAt([0,2.45,5.15],[0,1.06,0],[0,1,0]),rot=rotationY(state.angle);
      state.draws.forEach(function(item){
        var modelMat=mat4Mul(rot,item.world),mvp=mat4Mul(proj,mat4Mul(view,modelMat));
        gl.uniformMatrix4fv(loc.mvp,false,mvp);gl.uniformMatrix4fv(loc.model,false,modelMat);gl.uniform4fv(loc.color,item.color);gl.uniform1f(loc.metallic,item.metallic);
        gl.bindBuffer(gl.ARRAY_BUFFER,item.position);gl.enableVertexAttribArray(loc.position);gl.vertexAttribPointer(loc.position,3,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ARRAY_BUFFER,item.normal);gl.enableVertexAttribArray(loc.normal);gl.vertexAttribPointer(loc.normal,3,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,item.index);gl.drawElements(gl.TRIANGLES,item.count,item.indexType,0);
      });
      previousFrame=now;requestAnimationFrame(draw);
    }
    function pointerDown(e){state.dragX=e.clientX;state.didDrag=false;state.pauseUntil=Date.now()+2300;canvas.setPointerCapture&&canvas.setPointerCapture(e.pointerId);}
    function pointerMove(e){if(state.dragX===null)return;var dx=e.clientX-state.dragX;if(Math.abs(dx)<1)return;if(Math.abs(dx)>2)state.didDrag=true;state.angle+=dx*.012;state.dragX=e.clientX;state.pauseUntil=Date.now()+2300;}
    function pointerUp(){state.dragX=null;}
    canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',pointerUp);
    canvas.addEventListener('click',function(e){if(state.didDrag){e.preventDefault();e.stopPropagation();state.didDrag=false;}});
  }
  function fallback(canvas,type) {
    canvas.classList.add('zr-boda-model-fallback');canvas.style.backgroundImage='url("assets/boda-'+type+'-turntable.webp")';canvas.style.backgroundPosition='0% 0%';
    var frame=0,drag=null;var timer=setInterval(function(){if(!canvas.isConnected){clearInterval(timer);return;}if(drag===null){frame=(frame+1)%36;canvas.style.backgroundPosition=((frame%6)*20)+'% '+(Math.floor(frame/6)*20)+'%';}},120);canvas.__zrFallbackTimer=timer;
    canvas.addEventListener('pointerdown',function(e){drag=e.clientX;canvas.setPointerCapture&&canvas.setPointerCapture(e.pointerId)});
    canvas.addEventListener('pointermove',function(e){if(drag===null)return;var steps=Math.trunc((e.clientX-drag)/6);if(steps){frame=(frame-steps+36)%36;drag=e.clientX;canvas.style.backgroundPosition=((frame%6)*20)+'% '+(Math.floor(frame/6)*20)+'%';}});
    ['pointerup','pointercancel'].forEach(function(n){canvas.addEventListener(n,function(){drag=null})});
  }
  window.initZuguBodaModelViewers=function(container){
    (container||document).querySelectorAll('canvas[data-boda-model]').forEach(function(canvas){if(canvas.__zrModel)return;try{initViewer(canvas,canvas.getAttribute('data-boda-model'))}catch(error){console.warn('3D boda viewer setup failed:',error);fallback(canvas,canvas.getAttribute('data-boda-model'))}});
  };
})();
