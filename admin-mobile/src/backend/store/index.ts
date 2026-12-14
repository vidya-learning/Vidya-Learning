import { configureStore } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import { setOnAuthCleared, setOnTokensRefreshed } from '../api/apiClient';
import adminAuthReducer, { forceAdminLogout, updateAdminTokens } from './slices/adminAuthSlice';
import superAdminAuthReducer from './slices/superAdminAuthSlice';

export const store = configureStore({
  reducer: {
    adminAuth: adminAuthReducer,
    superAdminAuth: superAdminAuthReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({ serializableCheck: false }),
});

setOnAuthCleared(() => {
  store.dispatch(forceAdminLogout());
});

setOnTokensRefreshed((tokens) => {
  store.dispatch(updateAdminTokens(tokens));
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export const useAppDispatch = () => useDispatch<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

export default store;
