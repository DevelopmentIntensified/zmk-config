# Key event logger (klog) -- see src/klog.c
if(CONFIG_ZMK_KLOG)
  target_sources(app PRIVATE src/klog.c)
endif()
