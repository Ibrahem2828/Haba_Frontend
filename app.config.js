const staff = process.env.EXPO_PUBLIC_APP === 'staff'
if (!['staff','customer'].includes(process.env.EXPO_PUBLIC_APP)) throw Error('Select staff or customer')
const folder = './assets/brand/' + (staff ? 'Staff' : 'Customer')
const brand = require('./assets/brand/tokens.json')
module.exports = {
  name: staff ? 'حبّة رمان المحل' : 'حبّة رمان',
  slug: staff ? 'haba-staff' : 'haba-customer',
  version: '0.1.0', platforms: ['android'],
  icon: folder+'/Play-512.png',
  android: {
    package: staff ? 'com.habatrumman.staff' : 'com.habatrumman.customer',
    allowBackup:false,
    adaptiveIcon:{foregroundImage:folder+'/adaptive-foreground.png',
      backgroundColor:staff ? brand.staffBackground : brand.customerBackground}
  },
  extra:{supportsRTL:true,forcesRTL:true},
  plugins:['expo-secure-store']
}
