// UGN's solid-colour map renderer. Coordinates are relative to the player's feet.
import {Scene,Color,Fog,PerspectiveCamera,WebGLRenderer,InstancedMesh,BoxGeometry,MeshLambertMaterial,Matrix4,HemisphereLight,DirectionalLight,CanvasTexture,SRGBColorSpace} from 'three';
export function viewport(canvas,practice=false){
  const gl=new WebGLRenderer({canvas,antialias:false,powerPreference:'low-power'});
  const scene=new Scene(),camera=new PerspectiveCamera(72,1,.045,55);
  scene.background=new Color(0x899bdb);scene.fog=new Fog(0x899bdb,6,13);
  let sky;
  if(practice){
    const skybox=document.createElement('canvas');skybox.width=1024;skybox.height=768;
    const ctx=skybox.getContext('2d'),g=ctx.createLinearGradient(0,0,0,768);
    g.addColorStop(0,'#091130');g.addColorStop(.33,'#584393');g.addColorStop(.58,'#c381ac');g.addColorStop(1,'#161537');
    ctx.fillStyle=g;ctx.fillRect(0,0,1024,768);
    for(let i=1;i<360;i++){
      const x=i*797%1024,y=i*i*13%391;
      ctx.fillStyle=i%5?'#d6deff88':'#ffffff';ctx.fillRect(x,y,i%6?1:3,2);
    }
    sky=new CanvasTexture(skybox);sky.colorSpace=SRGBColorSpace;scene.background=sky;scene.fog=new Fog(0x8966bb,8,20);
  }
  scene.add(new HemisphereLight(0xfffaff,0x796d9d,1.75));
  const sun=new DirectionalLight(0xffedc5,2);sun.position.set(6,10,4);scene.add(sun);
  const geometry=new BoxGeometry(),mat=new MeshLambertMaterial();
  function batch(n){const m=new InstancedMesh(geometry,mat,n);m.count=0;m.frustumCulled=false;scene.add(m);return m}
  const tiles=batch(6000),people=batch(128),matrix=new Matrix4(),color=new Color();
  function draw(m,points){
    m.count=0;
    for(const [x,y,z,tint,w=1,h=1,d=1] of points){
      if(m.count>=m.instanceMatrix.count)break;
      matrix.makeScale(w,h,d).setPosition(x,y,z);
      m.setMatrixAt(m.count,matrix);m.setColorAt(m.count++,color.setHex(tint));
    }
    m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }
  const resize=()=>{
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    gl.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  };
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  let raf,first=true;
  function frame(){if(!document.hidden)gl.render(scene,camera);raf=requestAnimationFrame(frame)}
  frame();
  return {
    map(points){draw(tiles,points)},
    state([x,y,z],actors){
      if(first||camera.position.distanceToSquared({x,y:y+1.62,z})>16)camera.position.set(x,y+1.62,z);
      else camera.position.lerp({x,y:y+1.62,z},.8);
      first=false;draw(people,actors);
    },
    look(yaw,pitch){camera.rotation.set(pitch,yaw,0,'YXZ')},
    close(){cancelAnimationFrame(raf);sky?.dispose();observer.disconnect();tiles.dispose();people.dispose();geometry.dispose();mat.dispose();gl.dispose()}
  };
}
