import {
  Activity,
  BatteryCharging,
  CircleGauge,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  Compass,
  Droplet,
  Droplets,
  Eye,
  Flame,
  Gauge,
  Haze,
  Layers,
  MountainSnow,
  Radar,
  Snowflake,
  Sprout,
  Sun,
  SunDim,
  Sunrise,
  Thermometer,
  ThermometerSnowflake,
  ThermometerSun,
  Waves,
  Wind as WindIcon,
  WindArrowDown,
  Zap,
} from 'lucide-react';
import {
  AirTemperature,
  DewPointTemperature,
  ParticulateMatter25,
  Pressure,
  RelativeHumidity,
  SolarRadiation,
  Voltage,
  Wind,
} from '@/assets/icons/variable-icons';

import type { ReactNode } from 'react';

export const variables = [
  {
    label: 'Air temperature',
    value: 'air_temp',
    apiLookup: ['air_temp'],
    icon: <AirTemperature className='size-9 text-neutral-800 dark:text-neutral-200' />,
  },
  {
    label: 'Dew point temp.',
    value: 'dew_point_temperature',
    apiLookup: ['dew_point_temperature'],
    icon: <DewPointTemperature className='size-7 text-neutral-800 dark:text-neutral-200' />,
  },
  {
    label: 'Relative humidity',
    value: 'relative_humidity',
    apiLookup: ['relative_humidity'],
    icon: <RelativeHumidity className='size-9 text-neutral-800 dark:text-neutral-200' />,
  },
  {
    label: 'Surface winds',
    value: 'wind_speed',
    apiLookup: ['wind_speed', 'wind_gust', 'wind_direction', 'wind_cardinal_direction'],
    icon: <Wind className='size-8 text-neutral-800 dark:text-neutral-200' />,
  },
  {
    label: 'Station pressure',
    value: 'pressure',
    apiLookup: ['pressure'],
    icon: <Pressure className='size-9 text-neutral-800 dark:text-neutral-200' />,
  },
  {
    label: 'PM2.5',
    value: 'PM_25_concentration',
    apiLookup: ['PM_25_concentration'],
    icon: <ParticulateMatter25 className='size-10 text-neutral-800 dark:text-neutral-200' />,
  },
  {
    label: 'Voltage',
    value: 'volt',
    apiLookup: ['volt'],
    icon: <Voltage className='size-8 text-neutral-800 dark:text-neutral-200' />,
  },
  {
    label: 'Solar radiation',
    value: 'solar_radiation',
    apiLookup: ['solar_radiation'],
    icon: <SolarRadiation className='size-4 text-neutral-800 dark:text-neutral-200' />,
  },
];

export function getVariableIcon(variableKey: string): ReactNode {
  const key = variableKey.toLowerCase();

  // Exact matches for custom brand variable icons
  if (key === 'air_temp') {
    return <AirTemperature className='size-5 shrink-0 text-current' />;
  }
  if (key === 'dew_point_temperature') {
    return <DewPointTemperature className='size-4 shrink-0 text-current' />;
  }
  if (key === 'relative_humidity') {
    return <RelativeHumidity className='size-5 shrink-0 text-current' />;
  }
  if (key === 'wind_speed') {
    return <Wind className='size-5 shrink-0 text-current' />;
  }
  if (key === 'pressure') {
    return <Pressure className='size-5 shrink-0 text-current' />;
  }
  if (key === 'pm_25_concentration') {
    return <ParticulateMatter25 className='size-5 shrink-0 text-current' />;
  }
  if (key === 'volt') {
    return <Voltage className='size-5 shrink-0 text-current' />;
  }
  if (key === 'solar_radiation') {
    return <SolarRadiation className='size-4 shrink-0 text-current' />;
  }

  // Temperature extremes & thermal indices
  if (key.includes('temp_high') || key.includes('heat_index')) {
    return <ThermometerSun className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('temp_low') || key.includes('wind_chill') || key.includes('freezing_temp')) {
    return <ThermometerSnowflake className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('soil_temp') || key.includes('soil_moist')) {
    return <Sprout className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('fuel') || key.includes('fire') || key.includes('fosberg')) {
    return <Flame className='size-4 shrink-0 text-current' />;
  }
  if (
    key.includes('water_temp') ||
    key.includes('water') ||
    key.includes('wave') ||
    key.includes('tide') ||
    key.includes('stream') ||
    key.includes('gage')
  ) {
    return <Waves className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('temp') || key.includes('tmp')) {
    return <Thermometer className='size-4 shrink-0 text-current' />;
  }

  // Wind & direction
  if (key.includes('direction') || key.includes('cardinal')) {
    return <Compass className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('vertical_vel') || key.includes('pressure_tendency') || key.includes('pressure_change')) {
    return <WindArrowDown className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('wind') || key.includes('gust')) {
    return <WindIcon className='size-4 shrink-0 text-current' />;
  }

  // Snow & ice
  if (key.includes('snow_depth') || key.includes('snow_water') || key.includes('snow_core')) {
    return <MountainSnow className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('snow_interval') || key.includes('snow_accum') || key.includes('snowfall')) {
    return <CloudSnow className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('snow') || key.includes('ice') || key.includes('freez') || key.includes('grip')) {
    return <Snowflake className='size-4 shrink-0 text-current' />;
  }

  // Precipitation & moisture
  if (key.includes('precip_storm')) {
    return <CloudRainWind className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('precip') && (key.includes('minute') || key.includes('5_') || key.includes('10_') || key.includes('15_') || key.includes('30_'))) {
    return <CloudDrizzle className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('precip') || key.includes('rain')) {
    return <CloudRain className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('dew') || key.includes('humid')) {
    return <Droplet className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('moist') || key.includes('evapo') || key.includes('vapor')) {
    return <Droplets className='size-4 shrink-0 text-current' />;
  }

  // Pressure & altimeter
  if (key.includes('altimeter')) {
    return <CircleGauge className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('press')) {
    return <Gauge className='size-4 shrink-0 text-current' />;
  }

  // Solar, UV & radiation
  if (key.includes('sunshine')) {
    return <Sunrise className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('outgoing_rad') || key.includes('diffuse_rad') || key.includes('uv')) {
    return <SunDim className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('rad') || key.includes('sun') || key.includes('photosynth')) {
    return <Sun className='size-4 shrink-0 text-current' />;
  }

  // Air quality & aerosols
  if (
    key.includes('concentration') ||
    key.includes('ozone') ||
    key.includes('pm_') ||
    key.includes('particulate') ||
    key.includes('aerosol') ||
    key.includes('black_carbon')
  ) {
    return <Haze className='size-4 shrink-0 text-current' />;
  }

  // Sky, clouds, visibility & weather codes
  if (key.includes('cloud_layer') || key.includes('ceiling')) {
    return <Layers className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('visib')) {
    return <Eye className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('fog') || key.includes('haze')) {
    return <CloudFog className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('cloud')) {
    return <Cloud className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('weather_') || key.includes('metar') || key.includes('synop')) {
    return <Radar className='size-4 shrink-0 text-current' />;
  }

  // Electrical & lightning
  if (key.includes('lightning')) {
    return <CloudLightning className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('volt')) {
    return <BatteryCharging className='size-4 shrink-0 text-current' />;
  }
  if (key.includes('electric')) {
    return <Zap className='size-4 shrink-0 text-current' />;
  }

  return <Activity className='size-4 shrink-0 text-current' />;
}
