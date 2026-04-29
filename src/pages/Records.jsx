import { useState, useEffect, useRef, useCallback } from 'react';
import { FaSearch, FaPlus, FaEdit, FaTrash } from 'react-icons/fa';
import ModalNewRecord from './records/ModalNewRecord';
import ModalEditRecord from './records/ModalEditRecord';
import PlantLoading from '../components/PlantLoading';
import { api } from '../api';
import { toast } from 'sonner';

function Records() {
  const [records, setRecords] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [dataToUpdate, setDataToUpdate] = useState(null);
  const [isEditRecord, setIsEditRecord] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const observerTarget = useRef(null);
  const isInInitialMount = useRef(true);
  const searchTimeoutRef = useRef(null);

  // 4. feat: Search from the backend
  const handleSearchPlants = useCallback(async (searchQuery) => {
    if (!searchQuery.trim()) {
      setCurrentPage(1);
      setHasMore(true);
      handleLoadRecords(1, false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.get('/plants/search', {
        params: {
          q: searchQuery,
          page: 1,
          limit: 20
        }
      });
      
      setRecords(response.data.data || []);
      setHasMore(response.data.has_more || false);
      setCurrentPage(1);
    } catch (error) {
      console.error('Search error:', error);
      toast.error("Error searching records.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 5 & 6. feat: Load paginated data from database
  const handleLoadRecords = async (page = 1, append = false) => {
    if (page === 1) {
      setIsLoading(true);
    } else {
      setIsLoadingMore(true);
    }

    try {
      const response = await api.get('/plants', {
        params: {
          page: page,
          limit: 20
        }
      });

      const newRecords = response.data.data || [];
      const totalPages = response.data.total_pages || 1;
      
      if (append) {
        setRecords(prev => [...prev, ...newRecords]);
      } else {
        setRecords(newRecords);
      }

      setHasMore(page < totalPages);
      setCurrentPage(page);
    } catch (error) {
      console.error('Load records error:', error);
      toast.error("Error loading records.");
      setHasMore(false);
    } finally {
      setIsLoading(false);
      setIsLoadingMore(false);
    }
  };

  // 2 & 3. feat: Add/Update record with loading state
  const handleAddRecord = async (formData) => {
    setIsLoading(true);
    try {
      const response = await api.post('/plants', formData);
      setRecords(prev => [response.data, ...prev]);
      toast.success("New record saved.");
      setIsModalOpen(false);
    } catch (error) {
      console.error(error);
      toast.error("Error encountered while saving record.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateRecord = async (data) => {
    setIsLoading(true);
    try {
      const response = await api.put(`plants/${data.id}`, data);
      setRecords(prev => prev.map(record => 
        record.id === data.id ? response.data : record
      ));
      toast.success("Plant data updated.");
      setIsEditRecord(false);
    } catch (error) {
      console.error(error);
      toast.error("Error encountered during update.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteRecord = async (data) => {
    try {
      const isDelete = confirm("Are you sure you want to delete this record?");
      if (isDelete) {
        await api.delete(`plants/${data.id}`);
        setRecords(prev => prev.filter(val => data.id !== val.id));
        toast.success("Plant data deleted.");
      }
    } catch (error) {
      console.error(error);
      toast.error("Error encountered while deleting record.");
    }
  };

  // Client-side filtering only when not searching from backend
  const filteredRecords = searchTerm 
    ? records 
    : records.filter(record =>
        record.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        record.variety?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        record.seedling_source?.toLowerCase().includes(searchTerm.toLowerCase())
      );

  const loadMore = useCallback(() => {
    if (!isLoadingMore && hasMore && !searchTerm) {
      const nextPage = currentPage + 1;
      handleLoadRecords(nextPage, true);
    }
  }, [isLoadingMore, hasMore, currentPage, searchTerm]);

  // Initial record loading
  useEffect(() => {
    handleLoadRecords(1, false);
  }, []);

  // Intersection observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore();
        }
      }, 
      { threshold: 0.1 }
    );

    const currentTarget = observerTarget.current;

    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [loadMore]);

  // Debounced search effect
  useEffect(() => {
    if (isInInitialMount.current) {
      isInInitialMount.current = false;
      return;
    }

    // Clear existing timeout
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (searchTerm) {
      // Debounce backend search by 500ms
      searchTimeoutRef.current = setTimeout(() => {
        handleSearchPlants(searchTerm);
      }, 500);
    } else {
      setCurrentPage(1);
      setHasMore(true);
      handleLoadRecords(1, false);
    }

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchTerm, handleSearchPlants]);

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <div className='flex flex-grow'></div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 
          transition duration-200 flex items-center gap-2 cursor-pointer"
        >
          <FaPlus />
          Add New Record
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-100 mb-6">
        <div className="relative">
          <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search records..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 
              focus:ring-green-500 focus:border-transparent outline-none"
          />
          {/* 1. UI: Loading icon during search */}
          {isLoading && searchTerm && (
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
              <PlantLoading size="sm" variant="spin" />
            </div>
          )}
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white rounded-lg shadow-md border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto max-h-[580px] overflow-y-auto">
          <table className="relative w-full">
            <thead className="bg-green-50 sticky top-0 z-10">
              <tr>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700">Plant Name</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700">Variety</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700">Batch Name</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700">Seedling Source</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700">Seedling Count</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700">Starting Fund</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700">Date Planted</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-gray-700"></th>
              </tr>
            </thead>
            <tbody>
              {/* 1. UI: Loading icon while loading records */}
              {isLoading && records.length === 0 ? (
                <tr>
                  <td colSpan={8} className='py-10'>
                    <PlantLoading size='2xl' variant='pulse' text="Loading records" />
                  </td>
                </tr>
              ) : (
                <>
                  {filteredRecords.map((record) => (
                    <tr key={record.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-4 px-6 text-sm text-gray-800 font-medium">{record.name}</td>
                      <td className="py-4 px-6 text-sm text-gray-600">{record?.variety || "-"}</td>
                      <td className="py-4 px-6 text-sm text-gray-600">{record?.batch_name || "-"}</td>
                      <td className="py-4 px-6 text-sm text-gray-800 font-medium">{record?.seedling_source || "-"}</td>
                      <td className="py-4 px-6 text-sm text-gray-600">{record?.seedling_count || "-"}</td>
                      <td className="py-4 px-6 text-sm text-gray-600">{record?.starting_fund || "0"}</td>
                      <td className="py-4 px-6 text-sm text-gray-600">{record?.date_planted || "-"}</td>
                      <td className="py-4 px-6">
                        <div className="flex gap-2">
                          <button 
                            className="cursor-pointer text-blue-600 hover:text-blue-700 p-2 hover:bg-blue-50 rounded"
                            title="Edit Record"
                            onClick={() => { setDataToUpdate(record); setIsEditRecord(true); }}
                          >
                            <FaEdit />
                          </button>
                          <button 
                            className="cursor-pointer text-red-600 hover:text-red-700 p-2 hover:bg-red-50 rounded"
                            onClick={() => { handleDeleteRecord(record); }}
                            title="Delete Record"
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Loading more indicator */}
                  {isLoadingMore && (
                    <tr>
                      <td colSpan={8} className='py-6'>
                        <PlantLoading size='lg' variant='pulse' text="Loading more records..." />
                      </td>
                    </tr>
                  )}
                  
                  {/* Intersection observer target */}
                  {!searchTerm && hasMore && !isLoadingMore && (
                    <tr ref={observerTarget}>
                      <td colSpan={8} className='py-4 text-center text-gray-400 text-sm'>
                        Scroll for more...
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>

        {/* Empty search results */}
        {searchTerm && filteredRecords.length === 0 && !isLoading && (
          <div className="text-center py-8 text-gray-500">
            No records found matching your search.
          </div>
        )}

        {/* Empty state - no records at all */}
        {!isLoading && records.length === 0 && !searchTerm && (
          <div className="text-center py-8 text-gray-500">
            No records found. Add your first plant record!
          </div>
        )}

        {/* End of Records Indicator */}
        {!hasMore && records.length > 0 && !searchTerm && (
          <div className="text-center py-4 text-gray-400 text-sm border-t border-gray-100">
            No more records to load
          </div>
        )}
      </div>

      {/* 2. UI: Modal for adding new record */}
      <ModalNewRecord
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleAddRecord}
        isLoading={isLoading}
      />

      {/* 3. UI: Modal for updating record */}
      <ModalEditRecord
        isOpen={isEditRecord}
        onClose={() => setIsEditRecord(false)}
        data={dataToUpdate}
        onSubmit={handleUpdateRecord}
        isLoading={isLoading}
      />
    </div>
  );
}

export default Records;