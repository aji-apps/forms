function jSort(orders,u){const seen=jRecent(u);return orders.slice().sort((a,b)=>(seen[b.id]||0)-(seen[a.id]||0)||(Date.parse(b.updated_at)||0)-(Date.parse(a.updated_at)||0))}
