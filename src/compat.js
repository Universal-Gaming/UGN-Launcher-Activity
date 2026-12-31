// Earlier cached documents used activity.js and may lack the sign-in controls.
if(document.getElementById('practice')){
  import('./activity-play-v8.js');
}else{
  const next=new URL('./index.html',location.href);
  next.search=location.search;
  next.searchParams.set('ui','controls-v8');
  next.hash=location.hash;
  if(next.href!==location.href)location.replace(next.href);
}
