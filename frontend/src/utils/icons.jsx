// Centralized icon system using react-icons
import React from 'react';
import {
  FaTicketAlt,
  FaVoteYea,
  FaComments,
  FaChalkboardTeacher,
  FaCalendarCheck,
  FaDumbbell,
  FaCalendarAlt,
  FaSearch,
  FaCreditCard,
  FaEye,
  FaInbox,
  FaExclamationCircle,
  FaMapMarkerAlt,
} from 'react-icons/fa';
import {
  HiHome,
  HiCalendar,
  HiSearch,
  HiHeart,
  HiOutlineHeart,
  HiBell,
  HiOutlineBell,
} from 'react-icons/hi';
import {
  IoFitness,
  IoBasketball,
  IoSchool,
  IoPerson,
  IoShieldCheckmark,
  IoStorefront,
  IoBus,
  IoHammer,
  IoMegaphone,
  IoLocation,
  IoTime,
  IoPeople,
  IoCash,
  IoWallet,
  IoCard,
  IoStar,
  IoStarOutline,
  IoCheckmarkCircle,
  IoCloseCircle,
  IoCreate,
  IoTrash,
  IoAdd,
  IoRemove,
  IoChevronBack,
  IoChevronForward,
  IoChevronUp,
  IoChevronDown,
  IoClose,
  IoCheckmark,
  IoWarning,
  IoInformationCircle,
  IoFootball,
  IoBaseball,
  IoDownload,
  IoList,
  IoCube,
  IoDocument,
  IoArchive,
} from 'react-icons/io5';
import {
  FaBasketballBall,
  FaVolleyballBall,
  FaTableTennis,
} from 'react-icons/fa';
import {
  BsCalendarEvent,
  BsTicket,
  BsShop,
} from 'react-icons/bs';

// Centralized icon mapping - using the best icons from different libraries
export const Icons = {
  // Navigation
  home: HiHome,
  dashboard: HiHome,
  calendar: HiCalendar,
  search: HiSearch,
  ticket: BsTicket,
  
  // Favorites
  heart: HiHeart,
  heartEmpty: HiOutlineHeart,
  heartFilled: HiHeart,
  
  // Sports & Activities
  gym: IoFitness,
  court: IoBasketball,
  sports: IoBasketball,
  
  // Court types
  basketball: FaBasketballBall,
  tennis: FaTableTennis,
  football: IoFootball,
  volleyball: FaVolleyballBall,
  badminton: IoBaseball,
  squash: IoBasketball,
  
  // Financial
  wallet: IoWallet,
  money: IoCash,
  creditCard: FaCreditCard,
  card: FaCreditCard,
  
  // Social
  star: IoStar,
  starEmpty: IoStarOutline,
  vote: FaVoteYea,
  bell: HiBell,
  bellEmpty: HiOutlineBell,
  comment: FaComments,
  people: IoPeople,
  
  // Events
  bazaar: BsShop,
  shop: BsShop, // Alias for bazaar
  trip: IoBus,
  map: IoBus, // Alias for trip
  workshop: IoHammer,
  book: IoHammer, // Alias for workshop
  conference: IoMegaphone,
  storefront: IoStorefront, // For booth/vendor applications
  
  // Roles
  student: IoSchool,
  staff: IoPerson,
  professor: FaChalkboardTeacher,
  ta: IoSchool,
  vendor: IoStorefront,
  admin: IoShieldCheckmark,
  eventOffice: FaCalendarCheck,
  
  // Actions
  edit: IoCreate,
  delete: IoTrash,
  archive: IoArchive,
  add: IoAdd,
  plus: IoAdd,
  remove: IoRemove,
  check: IoCheckmark,
  close: IoClose,
  cancel: IoClose,
  save: IoCheckmark,
  download: IoDownload,
  document: IoDocument,
  
  // Navigation arrows
  chevronLeft: IoChevronBack,
  chevronRight: IoChevronForward,
  chevronUp: IoChevronUp,
  chevronDown: IoChevronDown,
  arrowLeft: IoChevronBack,
  arrowRight: IoChevronForward,
  
  // Status
  success: IoCheckmarkCircle,
  error: IoCloseCircle,
  warning: IoWarning,
  info: IoInformationCircle,
  information: IoInformationCircle,
  alertCircle: FaExclamationCircle,
  
  // Event details
  location: IoLocation,
  mapPin: FaMapMarkerAlt,
  time: IoTime,
  clock: IoTime,
  date: BsCalendarEvent,
  price: IoCash,
  capacity: IoPeople,
  
  // Gym session types
  yoga: IoFitness,
  pilates: IoFitness,
  aerobics: IoFitness,
  zumba: IoFitness,
  crossCircuit: IoFitness,
  kickBoxing: IoFitness,
  
  // Other
  loading: FaDumbbell, // Spinner alternative
  refresh: FaCalendarAlt,
  export: FaTicketAlt,
  filter: FaSearch,
  list: IoList,
  box: IoCube,
  users: IoPeople,
  inbox: FaInbox,
  eye: FaEye,
  view: FaEye,
};

// Helper component to render icons with consistent styling
export const Icon = ({ name, size = 20, color, className, style, ...props }) => {
  const IconComponent = Icons[name];
  
  if (!IconComponent) {
    console.warn(`Icon "${name}" not found in Icons mapping`);
    return null;
  }
  
  return (
    <IconComponent
      size={size}
      color={color}
      className={className}
      style={style}
      {...props}
    />
  );
};

// Export individual icons for direct use
export default Icons;

