function jOrderDisplayTitle(order){const kind=String(order.forms?.details?.kind??``).trim();return kind?`${kind} - ${order.number}`:order.number}
