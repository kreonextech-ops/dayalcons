/* eslint-disable */

import { HiX } from "react-icons/hi";
import Links from "./components/Links";

import SidebarCard from "components/sidebar/componentsrtl/SidebarCard";
import routes from "routes.js";

const Sidebar = ({ open, onClose }) => {
  return (
    <div
      className={`sm:none duration-175 linear fixed !z-50 flex h-screen flex-col bg-white pb-10 shadow-2xl shadow-white/5 transition-all dark:!bg-navy-800 dark:text-white md:!z-50 lg:!z-50 xl:!z-30 ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <span
        className="absolute top-4 right-4 block cursor-pointer p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-navy-700 transition-colors"
        onClick={onClose}
        title="Close Sidebar"
      >
        <HiX className="h-6 w-6 text-gray-600 dark:text-white" />
      </span>

      <div className={`mx-[20px] mt-[50px] flex items-center justify-center`}>
        <div className="mt-1 font-poppins text-[18px] font-bold text-center uppercase text-navy-700 dark:text-white leading-tight">
          Dayal Constructions <br/> & Co. <span className="font-medium">CRM</span>
        </div>
      </div>
      <div class="mt-[58px] mb-7 h-px bg-gray-300 dark:bg-white/30" />
      {/* Nav item */}

      <ul className="mb-auto pt-1 flex-1 overflow-y-auto">
        <Links routes={routes} />
      </ul>
    </div>
  );
};

export default Sidebar;
