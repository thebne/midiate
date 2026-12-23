import React, { Suspense, useContext } from 'react' 

const AppContext = React.createContext(null)

// HOC
export const wrapContext = (component, config) => {
  return React.memo(() => (
    <AppContext.Provider value={config}>
      {/* components may be lazy */}
      <Suspense fallback={null}>
        {React.createElement(component)}
      </Suspense>
    </AppContext.Provider>
  ))
}

export const useConfig = () => useContext(AppContext)
