// UGN's solid-colour map renderer. Coordinates are relative to the player's feet.
import {Scene,Color,Fog,PerspectiveCamera,WebGLRenderer,InstancedMesh,BoxGeometry,MeshLambertMaterial,Matrix4,HemisphereLight,DirectionalLight} from 'three';
export function viewport(canvas){
  const gl=new WebGLRenderer({canvas,antialias:false,powerPreference:'low-power'});
  const scene=new Scene(),camera=new PerspectiveCamera(72,1,.045,55);
  scene.background=new Color(0x899bdb);scene.fog=new Fog(0x899bdb,6,13);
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
  function frame(){gl.render(scene,camera);raf=requestAnimationFrame(frame)}
  frame();
  return {
    map(points){draw(tiles,points)},
    state([x,y,z],actors){
      if(first||camera.position.distanceToSquared({x,y:y+1.62,z})>16)camera.position.set(x,y+1.62,z);
      else camera.position.lerp({x,y:y+1.62,z},.8);
      first=false;draw(people,actors);
    },
    look(yaw,pitch){camera.rotation.set(pitch,yaw,0,'YXZ')},
    close(){cancelAnimationFrame(raf);observer.disconnect();tiles.dispose();people.dispose();geometry.dispose();mat.dispose();gl.dispose()}
  };
}
