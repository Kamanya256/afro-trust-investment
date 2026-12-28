import {Navigate,useParams} from 'react-router-dom';
export default function PublicProviderPortfolioPage(){const {providerId}=useParams();return <Navigate replace to={`/professionals/${providerId}?section=Portfolio`}/>}
