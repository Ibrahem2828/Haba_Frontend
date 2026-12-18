import {registerRootComponent} from 'expo'
import {I18nManager} from 'react-native'
import Customer from './apps/customer/App'
import Staff from './apps/staff/App'
I18nManager.allowRTL(true)
I18nManager.forceRTL(true)
registerRootComponent(process.env.EXPO_PUBLIC_APP==='staff'? Staff: Customer)
