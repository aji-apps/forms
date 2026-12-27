function jWorkState(order){const s=order?.forms?.workState;return Object.hasOwn(jStates,s)?s:s===`complete`||s===`delivered`?`executed`:`new`}
