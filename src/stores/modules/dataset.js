// AI写的，不太熟
import { ref, computed } from 'vue'
import { defineStore } from 'pinia'

export const useDatasetStore = defineStore(
  'dataset',
  () => {
    // 数据集名称
    const datasetName = ref('')
    // 数据集字段（表头）
    const fields = ref([])
    // 数据集内容（行数据）
    const rows = ref([])

    // 数据条数
    const rowCount = computed(() => rows.value.length)
    // 字段个数
    const fieldCount = computed(() => fields.value.length)

    // 设置数据集
    const setDataset = (name, header, data) => {
      datasetName.value = name
      fields.value = header
      rows.value = data
    }

    // 清空数据集
    const clearDataset = () => {
      datasetName.value = ''
      fields.value = []
      rows.value = []
    }

    // 判断是否有数据
    const hasData = computed(() => rows.value.length > 0)

    return {
      datasetName,
      fields,
      rows,
      rowCount,
      fieldCount,
      hasData,
      setDataset,
      clearDataset,
    }
  },
  {
    persist: true,
  },
)
