function amUseStatus(){const [state,setState]=_.useState(amState);_.useEffect(()=>{amListeners.add(setState);setState(amState);return ()=>amListeners.delete(setState)},[]);return state;}
